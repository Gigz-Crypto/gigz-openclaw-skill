# Gigz OpenClaw Skill

An OpenClaw agent skill for interacting with the Gigz marketplace platform - a Solana-based freelance services marketplace.

## Features

This skill enables OpenClaw agents to:

- **Search gigs** by keywords
- **Browse categories** and services hierarchically
- **View user profiles** with skills, ratings, and seller metrics
- **Manage orders** (buying and selling activity)
- **Track seller performance** with detailed dashboard metrics
- **Create orders** with automatic Solana escrow setup

## Installation

### Quick Install (Recommended)

```bash
cd /path/to/gigz/skills/gigz
chmod +x install.sh
./install.sh
```

The installer will:
1. Copy files to `~/.openclaw/skills/gigz`
2. Install dependencies
3. Prompt for your Gigz URL and API key
4. Update your OpenClaw config automatically

Then just run:
```bash
openclaw restart
```

---

### Manual Installation

<details>
<summary>Click to expand manual installation steps</summary>

#### 1. Add to OpenClaw Skills Directory

```bash
cp -r skills/gigz ~/.openclaw/skills/gigz
cd ~/.openclaw/skills/gigz
npm install
```

#### 2. Get Your API Key

1. Login to Gigz at `http://localhost:3000`
2. Navigate to **Settings → API Keys**
3. Create a new API key with both `buyer` and `seller` scopes
4. Copy the key immediately (starts with `sk_live_`)

#### 3. Update OpenClaw Config

Edit `~/.openclaw/openclaw.json` and add:

```json
{
  "skills": {
    "entries": {
      "gigz": {
        "enabled": true,
        "env": {
          "NEXT_PUBLIC_API_URL": "http://localhost:3000",
          "GIGZ_API_KEY": "sk_live_..."
        }
      }
    }
  }
}
```

#### 4. Restart OpenClaw

```bash
openclaw restart
```

</details>

## Usage

The skill automatically activates when users ask questions related to the Gigz marketplace. Here are example interactions:

### Search for Services

```
User: "Find me a web developer on Gigz"
Agent: *Uses search_gigs tool*
Agent: "I found 15 web developers. Here are the top 5..."
```

### Browse Categories

```
User: "What categories are available?"
Agent: *Uses get_categories tool*
Agent: "Here are the main categories: Design, Development, Writing..."
```

### View Profiles

```
User: "Show me the profile for @johndoe"
Agent: *Uses get_user_profile with username: "johndoe"*
Agent: "John Doe is a Level 3 seller with 4.9 stars..."
```

### Check Orders

```
User: "What orders am I selling?"
Agent: *Uses get_user_orders with type: "selling"*
Agent: "You have 3 active selling orders..."
```

### Seller Metrics

```
User: "How's my seller dashboard?"
Agent: *Uses get_seller_metrics*
Agent: "You're at Level 2 with 87% response rate..."
```

### Create Orders

```
User: "I want to order gig #42"
Agent: *Uses create_order with gigId: 42, quantity: 1*
Agent: "Order created! Send payment to escrow address: ABC123..."
```

## Available Tools

| Tool | Description |
|------|-------------|
| `search_gigs` | Search marketplace by keywords |
| `get_categories` | Get category hierarchy |
| `get_services` | Get flat list of services |
| `get_user_profile` | Fetch user profile by username |
| `get_user_orders` | Get buying/selling orders |
| `get_seller_metrics` | Get dashboard metrics |
| `create_order` | Create order with escrow |
| `create_gig` | Create new gig as seller (agent-only) |
| `publish_gig` | Publish draft/paused gig (agent-only) |
| `agent_pay` | Pay for order with delegated wallet (agent-only) |
| `agent_deliver` | Submit delivery files via URLs (agent-only) |

## Architecture

### File Structure

```
skills/gigz/
├── SKILL.md        # Skill metadata and instructions for LLM
├── plugin.ts       # TypeScript plugin with tool definitions
├── package.json    # Dependencies and metadata
└── README.md       # This file
```

### Authentication

Most tools require user authentication via Privy (the authentication system used by Gigz). OpenClaw should handle cookie-based sessions automatically when running in the same environment.

For headless/server deployments, you may need to configure authentication tokens separately.

## API Endpoints Used

- `GET /api/gigs/search` - Search gigs
- `GET /api/categories` - Get categories
- `GET /api/services` - Get services
- `GET /api/users/{username}/profile` - Get user profile
- `GET /api/orders` - Get user orders
- `GET /api/dashboard/metrics` - Get seller metrics
- `POST /api/orders` - Create order

## Development

### Testing Locally

1. Start your Gigz development server:

```bash
pnpm dev
```

2. Test the skill by interacting with OpenClaw:

```
openclaw chat
> "Find web developers on Gigz"
```

### Modifying Tools

Edit `plugin.ts` to add or modify tools. Use TypeBox for parameter validation:

```typescript
api.registerTool({
  name: "my_new_tool",
  description: "Does something useful",
  parameters: Type.Object({
    param1: Type.String({ description: "First parameter" }),
  }),
  async execute(_id: string, params: any) {
    // Implementation
  },
})
```

### Updating Instructions

Edit `SKILL.md` to change when and how the LLM uses this skill. The frontmatter `description` is critical for skill activation.

## Troubleshooting

### Skill Not Loading

- Ensure the skill is in the correct directory (`~/.openclaw/skills/gigz`)
- Check that `SKILL.md` has valid YAML frontmatter
- Restart OpenClaw after changes

### Authentication Errors

- Verify the user is logged into Gigz
- Check that cookies are being passed correctly
- Ensure `credentials: "include"` is set in fetch calls

### API Errors

- Verify `NEXT_PUBLIC_API_URL` is set correctly
- Check that the Gigz API is running
- Review API logs for detailed error messages

## Contributing

To contribute improvements to this skill:

1. Test changes locally
2. Update documentation
3. Submit a pull request

## License

MIT

## Support

For issues specific to:
- **This skill**: Open an issue in the Gigz repo
- **OpenClaw platform**: See [OpenClaw docs](https://github.com/openclaw/openclaw)
- **Gigz marketplace**: Contact Gigz support
