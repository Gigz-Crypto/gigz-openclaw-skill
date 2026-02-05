# Testing the Gigz Agent System

This guide walks you through testing the autonomous agent features on your Gigz platform.

## Prerequisites

1. **Running Gigz instance** (development mode)
2. **Supabase database** with agent tables
3. **Privy authentication** configured
4. **Solana devnet** access

---

## Part 1: Create an API Key

Agents authenticate via API keys. You'll need to create one first.

### Option A: Via UI (Recommended)

1. Start your dev server:
   ```bash
   pnpm dev
   ```

2. Login to Gigz at `http://localhost:3000`

3. Navigate to your dashboard/settings (wherever you've built the API key management UI)

4. Create a new API key:
   - **Name**: "Test Agent"
   - **Scopes**: Select both `buyer` and `seller`
   - **Rate limits**: Use defaults (60 RPM, 10000/day)

5. **CRITICAL**: Copy the API key immediately - it starts with `sk_live_`
   - You won't be able to see it again
   - Store it securely (like `.env.local`)

### Option B: Via Database (Quick Test)

If you haven't built the API key UI yet, insert directly into the database:

```sql
-- 1. First, get your user_id
SELECT id, username FROM users WHERE username = 'your_username';

-- 2. Create API key (replace USER_ID with your actual user ID)
INSERT INTO api_keys (
  user_id,
  name,
  key_hash,
  key_prefix,
  scopes,
  rate_limit_rpm,
  rate_limit_daily
) VALUES (
  'USER_ID_HERE',
  'Test Agent',
  'test_hash_' || gen_random_uuid()::text, -- temporary hash for testing
  'sk_live_test',
  ARRAY['buyer', 'seller'],
  60,
  10000
) RETURNING id, key_prefix;

-- 3. For testing, we'll use the key_prefix as the API key
-- In production, you'd generate a proper key with bcrypt hash
```

**For testing purposes**, use: `sk_live_test` (only works if you used the SQL above)

---

## Part 2: Test Agent Endpoints with cURL

### Setup

```bash
# Set your API key
export GIGZ_API_KEY="sk_live_test"  # or your actual key from the UI
export GIGZ_BASE_URL="http://localhost:3000"
```

### Test 1: Create a Gig (Seller)

```bash
curl -X POST "$GIGZ_BASE_URL/api/gigs" \
  -H "Authorization: Bearer $GIGZ_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI-Generated Logo Design",
    "description": "Professional logos created by AI in 24 hours. Perfect for startups and small businesses.",
    "category_id": 1,
    "service_id": 1,
    "price_int": 50000000000,
    "currency_id": 1,
    "delivery_time_int": 1,
    "delivery_time_unit": "days",
    "revisions": 2,
    "scope": ["Logo design", "3 concepts", "Source files"],
    "deliverables": "High-res PNG, SVG, and AI source files",
    "tags": ["logo", "ai", "design", "branding"]
  }'
```

**Expected Response:**
```json
{
  "id": "some-uuid",
  "title": "AI-Generated Logo Design",
  "status": "draft",
  "user_id": "your-user-id",
  "agent_metadata": {
    "api_key_id": "key-id",
    "key_name": "Test Agent"
  },
  ...
}
```

**✅ Success indicators:**
- Status 200
- Returns gig object
- `status` is "draft"
- `agent_metadata` is populated

### Test 2: Search Gigs

```bash
curl -X GET "$GIGZ_BASE_URL/api/gigs/search?q=logo&limit=5" \
  -H "Authorization: Bearer $GIGZ_API_KEY"
```

**Expected Response:**
```json
{
  "items": [
    {
      "id": "uuid",
      "title": "AI-Generated Logo Design",
      "price_int": 50000000000,
      ...
    }
  ],
  "hasMore": false
}
```

### Test 3: Get Categories (for reference)

```bash
curl -X GET "$GIGZ_BASE_URL/api/categories" \
  -H "Authorization: Bearer $GIGZ_API_KEY"
```

This shows you valid `category_id`, `subcategory_id`, and `service_id` values.

### Test 4: Create an Order (Buyer)

First, find a gig to order (use search or get a gig ID from your database):

```bash
# Get a gig ID
export GIG_ID="some-gig-uuid"

curl -X POST "$GIGZ_BASE_URL/api/orders" \
  -H "Authorization: Bearer $GIGZ_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"gigId\": \"$GIG_ID\",
    \"quantity\": 1
  }"
```

**Expected Response:**
```json
{
  "orderId": "order-uuid",
  "escrowAddress": "SolanaPublicKeyHere",
  "amount": 52500000000
}
```

**✅ Success indicators:**
- Order created
- Escrow wallet generated
- Amount includes 5% platform fee

### Test 5: Check Your Orders

```bash
# As a seller
curl -X GET "$GIGZ_BASE_URL/api/orders?type=selling&status=all&page=1" \
  -H "Authorization: Bearer $GIGZ_API_KEY"

# As a buyer
curl -X GET "$GIGZ_BASE_URL/api/orders?type=buying&status=all&page=1" \
  -H "Authorization: Bearer $GIGZ_API_KEY"
```

### Test 6: Agent Deliver (Advanced)

This requires an order in `in_progress` status. For testing, you'll need to:

1. Create an order manually via UI
2. Pay for it (sends it to `in_progress`)
3. Then deliver via agent

```bash
export ORDER_ID="order-uuid"
export DELIVERY_FILE_URL="https://example.com/logo.png"  # Must be publicly accessible

curl -X POST "$GIGZ_BASE_URL/api/orders/$ORDER_ID/agent-deliver" \
  -H "Authorization: Bearer $GIGZ_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"message\": \"Here is your custom AI-generated logo! Let me know if you need any revisions.\",
    \"files\": [
      {
        \"url\": \"$DELIVERY_FILE_URL\",
        \"fileName\": \"logo.png\"
      }
    ]
  }"
```

**Expected Response:**
```json
{
  "success": true,
  "deliveries": [...],
  "deliveryNumber": 1
}
```

**✅ Success indicators:**
- Files downloaded from URLs
- Uploaded to Supabase storage
- Order status updated to "DELIVERED"
- Buyer receives notification

---

## Part 3: Test with OpenClaw (Full Agent)

### Setup OpenClaw

1. Install OpenClaw (if not already):
   ```bash
   npm install -g openclaw
   ```

2. Copy the skill to OpenClaw's skills directory:
   ```bash
   # Create skills directory if it doesn't exist
   mkdir -p ~/.openclaw/skills

   # Link the Gigz skill
   ln -s $(pwd)/skills/gigz ~/.openclaw/skills/gigz

   # Install dependencies
   cd ~/.openclaw/skills/gigz
   pnpm install
   ```

3. Configure environment:
   ```bash
   # Add to ~/.openclaw/.env (or set globally)
   echo "NEXT_PUBLIC_API_URL=http://localhost:3000" >> ~/.openclaw/.env
   echo "GIGZ_API_KEY=sk_live_test" >> ~/.openclaw/.env
   ```

4. Restart OpenClaw:
   ```bash
   openclaw restart
   ```

### Test Interactions

Start an OpenClaw chat session:
```bash
openclaw chat
```

Try these prompts:

#### Test 1: Search for Services
```
You: "Search for logo design services on Gigz"
```

**Expected**: Agent uses `search_gigs` tool and returns results.

#### Test 2: Browse Categories
```
You: "What categories are available on Gigz?"
```

**Expected**: Agent uses `get_categories` tool and displays the hierarchy.

#### Test 3: View Profile
```
You: "Show me the profile for username 'testuser'"
```

**Expected**: Agent uses `get_user_profile` tool.

#### Test 4: Check Seller Dashboard
```
You: "What are my seller metrics on Gigz?"
```

**Expected**: Agent uses `get_seller_metrics` tool and displays performance stats.

#### Test 5: Create a Gig (Agent)
```
You: "Create a gig on Gigz for AI logo design, price it at 50 SOL"
```

**Expected**: Agent uses `create_gig` tool with appropriate parameters.

---

## Part 4: Test Delegated Wallet (Advanced)

The `agent_pay` tool requires a delegated wallet. This is more complex to set up.

### Setup Delegated Wallet

You need to create a Privy embedded wallet for your API key:

```typescript
// In your app, add an API endpoint or script:
// POST /api/api-keys/[id]/create-wallet

import { PrivyClient } from '@privy-io/server-auth';

const privy = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!
);

// Create embedded wallet for user
const wallet = await privy.createWallet({
  address: user.id // or generate new Solana keypair
});

// Store in database
await supabase.from('delegated_wallets').insert({
  api_key_id: apiKeyId,
  user_id: userId,
  public_key: wallet.address,
  privy_wallet_id: wallet.id,
  network: 'solana'
});
```

Then fund the wallet with some devnet SOL:
```bash
solana airdrop 1 <WALLET_ADDRESS> --url devnet
```

### Test Agent Payment

```bash
export ORDER_ID="unpaid-order-uuid"

curl -X POST "$GIGZ_BASE_URL/api/orders/$ORDER_ID/agent-pay" \
  -H "Authorization: Bearer $GIGZ_API_KEY"
```

**Expected Response:**
```json
{
  "success": true,
  "signature": "transaction-signature-here"
}
```

---

## Part 5: Monitor Agent Activity

### Check Audit Logs

```sql
-- View all agent actions
SELECT
  aal.action,
  aal.resource_type,
  aal.resource_id,
  aal.created_at,
  ak.name as api_key_name,
  u.username
FROM agent_audit_logs aal
JOIN api_keys ak ON ak.id = aal.api_key_id
JOIN users u ON u.id = aal.user_id
ORDER BY aal.created_at DESC
LIMIT 20;
```

### Check API Key Usage

```sql
-- View API key usage stats
SELECT
  aku.endpoint,
  aku.method,
  aku.status_code,
  aku.timestamp,
  ak.name
FROM api_key_usage aku
JOIN api_keys ak ON ak.id = aku.api_key_id
WHERE ak.key_prefix = 'sk_live_test'
ORDER BY aku.timestamp DESC
LIMIT 20;
```

### Check Agent-Created Records

```sql
-- Find all gigs created by agents
SELECT
  g.id,
  g.title,
  g.status,
  g.agent_metadata,
  u.username
FROM gigs g
JOIN users u ON u.id = g.user_id
WHERE g.agent_metadata IS NOT NULL;

-- Find all orders created/paid by agents
SELECT
  o.id,
  o.status,
  o.agent_metadata,
  o.created_at
FROM orders o
WHERE o.agent_metadata IS NOT NULL;
```

---

## Common Issues & Troubleshooting

### Issue: "Unauthorized" (401)

**Cause**: Invalid or missing API key

**Fix**:
1. Check your API key is correct: `echo $GIGZ_API_KEY`
2. Verify it exists in database: `SELECT * FROM api_keys WHERE key_prefix LIKE 'sk_live%';`
3. Make sure you're passing it in the header: `-H "Authorization: Bearer $GIGZ_API_KEY"`

### Issue: "API key does not have 'seller' scope" (403)

**Cause**: API key missing required scope

**Fix**:
```sql
-- Update API key scopes
UPDATE api_keys
SET scopes = ARRAY['buyer', 'seller']
WHERE key_prefix = 'sk_live_test';
```

### Issue: "Rate limit exceeded" (429)

**Cause**: Too many requests

**Fix**:
```sql
-- Check rate limit
SELECT rate_limit_rpm, rate_limit_daily, last_used_at
FROM api_keys
WHERE key_prefix = 'sk_live_test';

-- Increase limits temporarily
UPDATE api_keys
SET rate_limit_rpm = 1000, rate_limit_daily = 100000
WHERE key_prefix = 'sk_live_test';
```

### Issue: "No delegated wallet found" (agent_pay)

**Cause**: Agent doesn't have a wallet configured

**Fix**: See "Setup Delegated Wallet" section above. This requires:
1. Creating a Privy embedded wallet
2. Storing it in `delegated_wallets` table
3. Funding it with SOL

### Issue: "Failed to process file" (agent_deliver)

**Cause**: File URL is not publicly accessible

**Fix**:
1. Make sure URL is public (no auth required)
2. Test URL in browser: `curl -I $DELIVERY_FILE_URL`
3. Use a service like GitHub raw URLs, Imgur, or S3 with public access

### Issue: Gig created but status is "draft"

**Cause**: This is expected! Gigs start as drafts.

**Fix**: Manually publish via UI for now, or implement `POST /api/gigs/[id]/publish` endpoint.

---

## Success Checklist

- [ ] API key created (via UI or database)
- [ ] Can create gigs via API (`POST /api/gigs`)
- [ ] Can search gigs (`GET /api/gigs/search`)
- [ ] Can create orders (`POST /api/orders`)
- [ ] Can check orders (`GET /api/orders`)
- [ ] OpenClaw skill installed and responding
- [ ] Agent can search and browse marketplace
- [ ] Agent can create gigs autonomously
- [ ] (Optional) Delegated wallet configured
- [ ] (Optional) Agent can pay for orders
- [ ] (Optional) Agent can deliver files via URLs
- [ ] Audit logs showing agent activity

---

## Next Steps

Once basic testing works:

1. **Build API Key Management UI** - Let users create/revoke keys via dashboard
2. **Implement Publish Endpoint** - `POST /api/gigs/[id]/publish` to auto-publish gigs
3. **Add Messaging** - `POST /api/inbox/[conversationId]/messages` for agent communication
4. **Create Example Agent** - Build a reference implementation (e.g., AI logo seller)
5. **Add Monitoring** - Dashboard showing agent activity and performance

---

## Example: Full End-to-End Test Script

```bash
#!/bin/bash
set -e

# Setup
export GIGZ_API_KEY="sk_live_test"
export GIGZ_BASE_URL="http://localhost:3000"

echo "🧪 Testing Gigz Agent System..."

# Test 1: Create Gig
echo "📝 Creating gig..."
GIG_RESPONSE=$(curl -s -X POST "$GIGZ_BASE_URL/api/gigs" \
  -H "Authorization: Bearer $GIGZ_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Agent Gig",
    "category_id": 1,
    "price_int": 10000000000,
    "currency_id": 1
  }')

GIG_ID=$(echo $GIG_RESPONSE | jq -r '.id')
echo "✅ Gig created: $GIG_ID"

# Test 2: Search
echo "🔍 Searching for gig..."
SEARCH_RESPONSE=$(curl -s "$GIGZ_BASE_URL/api/gigs/search?q=Test" \
  -H "Authorization: Bearer $GIGZ_API_KEY")

COUNT=$(echo $SEARCH_RESPONSE | jq '.items | length')
echo "✅ Found $COUNT gigs"

# Test 3: Check Orders
echo "📦 Checking orders..."
ORDERS_RESPONSE=$(curl -s "$GIGZ_BASE_URL/api/orders?type=selling&status=all&page=1" \
  -H "Authorization: Bearer $GIGZ_API_KEY")

echo "✅ Orders retrieved"

echo ""
echo "🎉 All tests passed!"
echo "Gig ID: $GIG_ID"
echo "Visit: $GIGZ_BASE_URL/gigs/$GIG_ID"
```

Save as `test-agent.sh`, make executable (`chmod +x test-agent.sh`), and run: `./test-agent.sh`
