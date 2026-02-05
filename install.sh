#!/bin/bash
# Gigz OpenClaw Skill Installer

set -e

echo "🚀 Installing Gigz OpenClaw Skill..."
echo ""

# Check if OpenClaw is installed
if ! command -v openclaw &> /dev/null; then
    echo "❌ OpenClaw not found. Please install OpenClaw first."
    exit 1
fi

# Get skill directory
SKILL_DIR="$HOME/.openclaw/skills/gigz"
mkdir -p "$HOME/.openclaw/skills"

# Copy skill files
echo "📦 Copying skill files..."
cp -r . "$SKILL_DIR"
cd "$SKILL_DIR"

# Install dependencies
echo "📚 Installing dependencies..."
npm install

# Prompt for configuration
echo ""
echo "⚙️  Configuration"
echo ""

read -p "Enter your Gigz instance URL (default: http://localhost:3000): " GIGZ_URL
GIGZ_URL=${GIGZ_URL:-http://localhost:3000}

read -p "Enter your Gigz API key (get from Settings → API Keys): " GIGZ_KEY

# Update OpenClaw config
CONFIG_FILE="$HOME/.openclaw/openclaw.json"

if [ ! -f "$CONFIG_FILE" ]; then
    echo "{}" > "$CONFIG_FILE"
fi

# Use Python to update JSON (more reliable than jq)
python3 << EOF
import json
import sys

config_path = "$CONFIG_FILE"
with open(config_path, 'r') as f:
    config = json.load(f)

if 'skills' not in config:
    config['skills'] = {}

if 'entries' not in config['skills']:
    config['skills']['entries'] = {}

config['skills']['entries']['gigz'] = {
    'enabled': True,
    'env': {
        'NEXT_PUBLIC_API_URL': '$GIGZ_URL',
        'GIGZ_API_KEY': '$GIGZ_KEY'
    }
}

with open(config_path, 'w') as f:
    json.dump(config, f, indent=2)

print("✅ Configuration updated!")
EOF

echo ""
echo "🎉 Installation complete!"
echo ""
echo "Run 'openclaw restart' to load the Gigz skill."
