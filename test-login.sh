#!/bin/bash

# Test login endpoint
API_URL="${1:-https://tanyai-noah-isme4297-g5fy8rvj.apn.leapcell.dev}"

echo "Testing login endpoint at: $API_URL/api/auth/login"
echo ""

# Test with credentials supplied out of band.
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.com}"
if [[ -z "${ADMIN_PASSWORD:-}" ]]; then
  echo "Set ADMIN_PASSWORD to the provisioned admin password before running this script." >&2
  exit 2
fi

echo "Testing with ${ADMIN_EMAIL} (password supplied via ADMIN_PASSWORD)..."
payload=$(jq -n --arg email "$ADMIN_EMAIL" --arg password "$ADMIN_PASSWORD" '{email: $email, password: $password}')
response=$(curl -s -X POST "$API_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "$payload")

echo "Response:"
echo "$response" | jq '.' 2>/dev/null || echo "$response"
echo ""

# Check if login successful
if echo "$response" | grep -q "accessToken"; then
  echo "✅ Login successful!"
else
  echo "❌ Login failed!"
fi
