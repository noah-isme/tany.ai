package ai

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/tanydotai/tanyai/backend/internal/requestid"
)

const (
	defaultGeminiEndpoint = "https://generativelanguage.googleapis.com"
	defaultGeminiModel    = "gemini-2.5-pro"
)

// Gemini implements the Provider interface using Google Gemini's REST API.
type Gemini struct {
	Key      string
	Model    string
	Client   *http.Client
	Endpoint string
}

// NewGemini constructs a Gemini provider with the supplied API key and model.
func NewGemini(key, model string) *Gemini {
	model = strings.TrimSpace(model)
	if model == "" {
		model = defaultGeminiModel
	}

	return &Gemini{
		Key:      strings.TrimSpace(key),
		Model:    model,
		Client:   &http.Client{Timeout: 15 * time.Second},
		Endpoint: defaultGeminiEndpoint,
	}
}

// Generate invokes the Gemini API to create a text response.
func (g *Gemini) Generate(ctx context.Context, r Request) (Response, error) {
	if strings.TrimSpace(r.Prompt) == "" {
		return Response{}, errors.New("prompt is required")
	}
	if g == nil {
		return Response{}, errors.New("gemini provider is not configured")
	}
	if strings.TrimSpace(g.Key) == "" {
		return Response{}, errors.New("missing GOOGLE_GENAI_API_KEY")
	}

	maxTokens := r.MaxTokens
	if maxTokens <= 0 {
		maxTokens = 512
	}
	temperature := r.Temperature
	if temperature <= 0 {
		temperature = 0.4
	}

	payload := map[string]any{
		"contents": []any{
			map[string]any{
				"parts": []any{
					map[string]any{"text": r.Prompt},
				},
			},
		},
		"generationConfig": map[string]any{
			"temperature":     temperature,
			"maxOutputTokens": maxTokens,
			"candidateCount":  1,
			"topP":            0.8,
			"topK":            20,
		},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return Response{}, fmt.Errorf("failed to encode request: %w", err)
	}

	endpoint := g.Endpoint
	if endpoint == "" {
		endpoint = defaultGeminiEndpoint
	}
	endpoint = strings.TrimSuffix(endpoint, "/")

	apiURL := fmt.Sprintf("%s/v1beta/models/%s:generateContent", endpoint, g.Model)
	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		apiURL,
		bytes.NewReader(body),
	)
	if err != nil {
		return Response{}, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", g.Key)

	client := g.Client
	if client == nil {
		client = http.DefaultClient
	}

	started := time.Now()
	requestID := requestid.FromContext(ctx)
	if requestID == "" {
		requestID = uuid.NewString()
	}
	resp, err := client.Do(req)
	if err != nil {
		slog.Warn("gemini_generation_failed", "model", g.Model, "request_id", requestID, "latency_ms", time.Since(started).Milliseconds(), "error", err)
		return Response{}, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 8<<10))
		slog.Warn("gemini_generation_failed", "model", g.Model, "request_id", requestID, "latency_ms", time.Since(started).Milliseconds(), "status", resp.StatusCode)
		return Response{}, fmt.Errorf(
			"gemini request failed: status=%d",
			resp.StatusCode,
		)
	}

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return Response{}, fmt.Errorf("failed to read response body: %w", err)
	}

	var decoded struct {
		Error struct {
			Code    int    `json:"code"`
			Message string `json:"message"`
			Status  string `json:"status"`
		} `json:"error"`
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
			FinishReason string `json:"finishReason"`
		} `json:"candidates"`
		UsageMetadata struct {
			PromptTokenCount     int `json:"promptTokenCount"`
			CandidatesTokenCount int `json:"candidatesTokenCount"`
			TotalTokenCount      int `json:"totalTokenCount"`
			ThoughtsTokenCount   int `json:"thoughtsTokenCount"`
		} `json:"usageMetadata"`
	}

	if err := json.NewDecoder(bytes.NewReader(bodyBytes)).Decode(&decoded); err != nil {
		return Response{}, fmt.Errorf("failed to decode gemini response: %w", err)
	}

	if decoded.Error.Message != "" {
		slog.Warn("gemini_generation_failed", "model", g.Model, "request_id", requestID, "latency_ms", time.Since(started).Milliseconds(), "status", decoded.Error.Status)
		return Response{}, fmt.Errorf("gemini API error: %s", decoded.Error.Message)
	}

	if len(decoded.Candidates) == 0 || len(decoded.Candidates[0].Content.Parts) == 0 {
		return Response{}, errors.New("empty response from gemini")
	}

	text := strings.TrimSpace(decoded.Candidates[0].Content.Parts[0].Text)
	if text == "" {
		return Response{}, errors.New("empty response from gemini")
	}

	slog.Info("gemini_generation_completed",
		"model", g.Model,
		"request_id", requestID,
		"latency_ms", time.Since(started).Milliseconds(),
		"prompt_tokens", decoded.UsageMetadata.PromptTokenCount,
		"candidate_tokens", decoded.UsageMetadata.CandidatesTokenCount,
		"thoughts_tokens", decoded.UsageMetadata.ThoughtsTokenCount,
		"total_tokens", decoded.UsageMetadata.TotalTokenCount,
	)

	return Response{
		Text: text,
		Usage: Usage{
			PromptTokens:     decoded.UsageMetadata.PromptTokenCount,
			CompletionTokens: decoded.UsageMetadata.CandidatesTokenCount,
			TotalTokens:      decoded.UsageMetadata.TotalTokenCount,
		},
	}, nil
}

// StreamGenerate invokes the Gemini API to stream a text response.
func (g *Gemini) StreamGenerate(ctx context.Context, r Request) (<-chan StreamChunk, error) {
	if strings.TrimSpace(r.Prompt) == "" {
		return nil, errors.New("prompt is required")
	}
	if g == nil {
		return nil, errors.New("gemini provider is not configured")
	}
	if strings.TrimSpace(g.Key) == "" {
		return nil, errors.New("missing GOOGLE_GENAI_API_KEY")
	}

	maxTokens := r.MaxTokens
	if maxTokens <= 0 {
		maxTokens = 512
	}
	temperature := r.Temperature
	if temperature <= 0 {
		temperature = 0.4
	}

	payload := map[string]any{
		"contents": []any{
			map[string]any{
				"parts": []any{
					map[string]any{"text": r.Prompt},
				},
			},
		},
		"generationConfig": map[string]any{
			"temperature":     temperature,
			"maxOutputTokens": maxTokens,
			"candidateCount":  1,
			"topP":            0.8,
			"topK":            20,
		},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("failed to encode request: %w", err)
	}

	endpoint := g.Endpoint
	if endpoint == "" {
		endpoint = defaultGeminiEndpoint
	}
	endpoint = strings.TrimSuffix(endpoint, "/")

	apiURL := fmt.Sprintf("%s/v1beta/models/%s:streamGenerateContent?alt=sse", endpoint, g.Model)
	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		apiURL,
		bytes.NewReader(body),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", g.Key)

	client := g.Client
	if client == nil {
		client = http.DefaultClient
	}
	
	streamClient := *client
	streamClient.Timeout = 60 * time.Second

	started := time.Now()
	requestID := requestid.FromContext(ctx)
	if requestID == "" {
		requestID = uuid.NewString()
	}
	resp, err := streamClient.Do(req)
	if err != nil {
		slog.Warn("gemini_stream_failed", "model", g.Model, "request_id", requestID, "latency_ms", time.Since(started).Milliseconds(), "error", err)
		return nil, err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		defer resp.Body.Close()
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 8<<10))
		slog.Warn("gemini_stream_failed", "model", g.Model, "request_id", requestID, "latency_ms", time.Since(started).Milliseconds(), "status", resp.StatusCode)
		return nil, fmt.Errorf("gemini stream request failed: status=%d", resp.StatusCode)
	}

	ch := make(chan StreamChunk)
	
	go func() {
		defer resp.Body.Close()
		defer close(ch)
		
		scanner := bufio.NewScanner(resp.Body)
		
		for scanner.Scan() {
			line := scanner.Text()
			if !strings.HasPrefix(line, "data: ") {
				continue
			}
			
			data := strings.TrimPrefix(line, "data: ")
			if data == "" || data == "[DONE]" {
				continue
			}
			
			var decoded struct {
				Candidates []struct {
					Content struct {
						Parts []struct {
							Text string `json:"text"`
						} `json:"parts"`
					} `json:"content"`
					FinishReason string `json:"finishReason"`
				} `json:"candidates"`
				UsageMetadata *struct {
					PromptTokenCount     int `json:"promptTokenCount"`
					CandidatesTokenCount int `json:"candidatesTokenCount"`
					TotalTokenCount      int `json:"totalTokenCount"`
				} `json:"usageMetadata"`
			}
			
			if err := json.Unmarshal([]byte(data), &decoded); err != nil {
				continue
			}
			
			if len(decoded.Candidates) == 0 {
				continue
			}
			
			candidate := decoded.Candidates[0]
			text := ""
			if len(candidate.Content.Parts) > 0 {
				text = candidate.Content.Parts[0].Text
			}
			
			done := candidate.FinishReason != "" || decoded.UsageMetadata != nil
			
			chunk := StreamChunk{
				Text: text,
				Done: done,
			}
			
			if done && decoded.UsageMetadata != nil {
				chunk.Usage = &Usage{
					PromptTokens:     decoded.UsageMetadata.PromptTokenCount,
					CompletionTokens: decoded.UsageMetadata.CandidatesTokenCount,
					TotalTokens:      decoded.UsageMetadata.TotalTokenCount,
				}
				slog.Info("gemini_stream_completed",
					"model", g.Model,
					"request_id", requestID,
					"latency_ms", time.Since(started).Milliseconds(),
					"prompt_tokens", chunk.Usage.PromptTokens,
					"candidate_tokens", chunk.Usage.CompletionTokens,
					"total_tokens", chunk.Usage.TotalTokens,
				)
			}
			
			select {
			case <-ctx.Done():
				return
			case ch <- chunk:
			}
			
			if done {
				return
			}
		}
	}()

	return ch, nil
}
