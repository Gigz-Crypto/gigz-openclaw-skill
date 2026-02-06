import { Type } from "@sinclair/typebox"

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
const API_KEY = process.env.GIGZ_API_KEY // Optional API key for agent auth

/**
 * Helper to build fetch headers with optional API key or cookie auth
 */
function getHeaders(includeContentType = false): HeadersInit {
  const headers: HeadersInit = {}

  if (API_KEY) {
    headers["Authorization"] = `Bearer ${API_KEY}`
  }

  if (includeContentType) {
    headers["Content-Type"] = "application/json"
  }

  return headers
}

/**
 * Check if configuration is valid
 */
function checkConfig(): string | null {
  if (!BASE_URL || BASE_URL === "http://localhost:3000") {
    return "⚠️ Gigz skill not configured. Please set NEXT_PUBLIC_API_URL in your OpenClaw config.\n\nAdd to ~/.openclaw/openclaw.json:\n```json\n\"skills\": {\n  \"entries\": {\n    \"gigz\": {\n      \"enabled\": true,\n      \"env\": {\n        \"NEXT_PUBLIC_API_URL\": \"http://your-gigz-instance:3000\",\n        \"GIGZ_API_KEY\": \"sk_live_...\"\n      }\n    }\n  }\n}\n```"
  }

  if (!API_KEY) {
    return "⚠️ No GIGZ_API_KEY set. Some features (creating gigs, agent payments) will require authentication. Get your API key from Gigz Settings → API Keys, then add it to your OpenClaw config."
  }

  return null
}

export default function (api: any) {
  // =====================================================================
  // TOOL: search_gigs
  // =====================================================================
  api.registerTool({
    name: "search_gigs",
    description:
      "Search for gigs/services in the Gigz marketplace by keyword query. Returns matching gigs with details about the service, pricing, and seller.",
    parameters: Type.Object({
      query: Type.String({ description: "Search query for finding gigs" }),
      limit: Type.Optional(
        Type.Number({
          description: "Number of results to return (1-50, default 20)",
          minimum: 1,
          maximum: 50,
        })
      ),
      offset: Type.Optional(
        Type.Number({
          description: "Offset for pagination (default 0)",
          minimum: 0,
        })
      ),
    }),
    async execute(_id: string, params: any) {
      const { query, limit = 20, offset = 0 } = params

      const url = new URL(`${BASE_URL}/api/gigs/search`)
      url.searchParams.set("q", query)
      url.searchParams.set("limit", String(limit))
      url.searchParams.set("offset", String(offset))

      const response = await fetch(url.toString(), {
        headers: getHeaders(),
        credentials: "include",
      })

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error searching gigs: ${response.status} ${response.statusText}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: get_categories
  // =====================================================================
  api.registerTool({
    name: "get_categories",
    description:
      "Fetch all categories with subcategories and services in hierarchical structure from the Gigz marketplace.",
    parameters: Type.Object({}),
    async execute(_id: string, _params: any) {
      const response = await fetch(`${BASE_URL}/api/categories`, {
        headers: getHeaders(),
        credentials: "include",
      })

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error fetching categories: ${response.status} ${response.statusText}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: get_services
  // =====================================================================
  api.registerTool({
    name: "get_services",
    description:
      "Fetch all available services in the Gigz marketplace as a flat list.",
    parameters: Type.Object({}),
    async execute(_id: string, _params: any) {
      const response = await fetch(`${BASE_URL}/api/services`, {
        headers: getHeaders(),
        credentials: "include",
      })

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error fetching services: ${response.status} ${response.statusText}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: get_user_profile
  // =====================================================================
  api.registerTool({
    name: "get_user_profile",
    description:
      "Fetch detailed profile information for a specific user by username, including skills, education, ratings, and gig counts.",
    parameters: Type.Object({
      username: Type.String({
        description: "Username of the profile to fetch",
      }),
    }),
    async execute(_id: string, params: any) {
      const { username } = params

      const response = await fetch(
        `${BASE_URL}/api/users/${encodeURIComponent(username)}/profile`,
        {
          headers: getHeaders(),
          credentials: "include",
        }
      )

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error fetching user profile: ${response.status} ${response.statusText}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: get_user_orders
  // =====================================================================
  api.registerTool({
    name: "get_user_orders",
    description:
      "Fetch orders for the authenticated user. Can filter by type (buying/selling), status, and pagination.",
    parameters: Type.Object({
      type: Type.Union([Type.Literal("buying"), Type.Literal("selling")], {
        description: 'Order type: "buying" or "selling"',
      }),
      status: Type.Optional(
        Type.String({
          description:
            'Filter by status: "all", "active", "completed", "cancelled", etc. Default: "all"',
        })
      ),
      page: Type.Optional(
        Type.Number({
          description: "Page number for pagination (default 1)",
          minimum: 1,
        })
      ),
    }),
    async execute(_id: string, params: any) {
      const { type, status = "all", page = 1 } = params

      const url = new URL(`${BASE_URL}/api/orders`)
      url.searchParams.set("type", type)
      url.searchParams.set("status", status)
      url.searchParams.set("page", String(page))

      const response = await fetch(url.toString(), {
        credentials: "include", // Send cookies for auth
      })

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error fetching orders: ${response.status} ${response.statusText}. User may need to be authenticated.`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: get_seller_metrics
  // =====================================================================
  api.registerTool({
    name: "get_seller_metrics",
    description:
      "Fetch comprehensive seller dashboard metrics for the authenticated user, including performance stats, earnings, level progression, and response times.",
    parameters: Type.Object({}),
    async execute(_id: string, _params: any) {
      const response = await fetch(`${BASE_URL}/api/dashboard/metrics`, {
        headers: getHeaders(),
        credentials: "include",
      })

      if (!response.ok) {
        return {
          content: [
            {
              type: "text",
              text: `Error fetching seller metrics: ${response.status} ${response.statusText}. User may need to be authenticated.`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: create_order
  // =====================================================================
  api.registerTool({
    name: "create_order",
    description:
      "Create a new order for a specific gig. Automatically sets up Solana escrow wallet for secure payment. Returns order ID, escrow address, and payment amount.",
    parameters: Type.Object({
      gigId: Type.Number({
        description: "The ID of the gig to order",
      }),
      quantity: Type.Number({
        description: "Quantity to order",
        minimum: 1,
      }),
    }),
    async execute(_id: string, params: any) {
      const { gigId, quantity } = params

      const response = await fetch(`${BASE_URL}/api/orders`, {
        method: "POST",
        headers: getHeaders(true),
        credentials: "include",
        body: JSON.stringify({ gigId, quantity }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return {
          content: [
            {
              type: "text",
              text: `Error creating order: ${response.status} ${response.statusText}. ${errorData.error || ""} ${JSON.stringify(errorData.details || {}, null, 2)}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: create_gig (AGENT)
  // =====================================================================
  api.registerTool({
    name: "create_gig",
    description:
      "Create a new gig/service listing. Requires API key with 'seller' scope. Gig starts as draft status.",
    parameters: Type.Object({
      title: Type.String({ description: "Gig title" }),
      description: Type.Optional(Type.String({ description: "Gig description" })),
      category_id: Type.Number({ description: "Category ID" }),
      subcategory_id: Type.Optional(Type.Number({ description: "Subcategory ID" })),
      service_id: Type.Optional(Type.Number({ description: "Service ID" })),
      price_int: Type.Number({ description: "Price in smallest currency unit" }),
      currency_id: Type.Optional(Type.Number({ description: "Currency ID (default: 1 for SOL)" })),
      delivery_time_int: Type.Optional(Type.Number({ description: "Delivery time amount" })),
      delivery_time_unit: Type.Optional(Type.String({ description: "Delivery time unit (days, hours)" })),
      revisions: Type.Optional(Type.Number({ description: "Number of revisions included" })),
      scope: Type.Optional(Type.Array(Type.String(), { description: "Scope items" })),
      deliverables: Type.Optional(Type.String({ description: "What buyer will receive" })),
      tags: Type.Optional(Type.Array(Type.String(), { description: "Tags" })),
    }),
    async execute(_id: string, params: any) {
      const response = await fetch(`${BASE_URL}/api/gigs`, {
        method: "POST",
        headers: getHeaders(true),
        credentials: "include",
        body: JSON.stringify(params),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return {
          content: [
            {
              type: "text",
              text: `Error creating gig: ${response.status} ${response.statusText}. ${errorData.error || ""}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: publish_gig (AGENT)
  // =====================================================================
  api.registerTool({
    name: "publish_gig",
    description:
      "Publish a draft or paused gig to make it live and visible to buyers. Requires API key with 'seller' scope.",
    parameters: Type.Object({
      gigId: Type.Number({
        description: "The ID of the gig to publish",
      }),
    }),
    async execute(_id: string, params: any) {
      const { gigId } = params

      const response = await fetch(`${BASE_URL}/api/gigs/${gigId}/agent-publish`, {
        method: "PUT",
        headers: getHeaders(),
        credentials: "include",
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return {
          content: [
            {
              type: "text",
              text: `Error publishing gig: ${response.status} ${response.statusText}. ${errorData.error || ""}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: agent_pay (AGENT)
  // =====================================================================
  api.registerTool({
    name: "agent_pay",
    description:
      "Pay for an order using agent's delegated wallet. Requires API key with 'buyer' scope. Automatically handles Solana/SPL token transfers to escrow.",
    parameters: Type.Object({
      orderId: Type.String({ description: "Order ID to pay for" }),
    }),
    async execute(_id: string, params: any) {
      const { orderId } = params

      const response = await fetch(`${BASE_URL}/api/orders/${orderId}/agent-pay`, {
        method: "POST",
        headers: getHeaders(true),
        credentials: "include",
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return {
          content: [
            {
              type: "text",
              text: `Error paying for order: ${response.status} ${response.statusText}. ${errorData.error || ""}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })

  // =====================================================================
  // TOOL: agent_deliver (AGENT)
  // =====================================================================
  api.registerTool({
    name: "agent_deliver",
    description:
      "Submit delivery files for an order via URLs. Requires API key with 'seller' scope. Server downloads files from URLs and stores them securely.",
    parameters: Type.Object({
      orderId: Type.String({ description: "Order ID to deliver" }),
      message: Type.String({ description: "Delivery message to buyer" }),
      files: Type.Array(
        Type.Object({
          url: Type.String({ description: "Public URL to download file from" }),
          fileName: Type.String({ description: "Original file name" }),
        }),
        { description: "Files to deliver (1-10)", minItems: 1, maxItems: 10 }
      ),
    }),
    async execute(_id: string, params: any) {
      const { orderId, message, files } = params

      const response = await fetch(`${BASE_URL}/api/orders/${orderId}/agent-deliver`, {
        method: "POST",
        headers: getHeaders(true),
        credentials: "include",
        body: JSON.stringify({ message, files }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return {
          content: [
            {
              type: "text",
              text: `Error delivering order: ${response.status} ${response.statusText}. ${errorData.error || ""} ${JSON.stringify(errorData.details || {}, null, 2)}`,
            },
          ],
        }
      }

      const data = await response.json()

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(data, null, 2),
          },
        ],
      }
    },
  })
}
