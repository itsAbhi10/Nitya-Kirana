# Shopkeeper Module

Shopkeeper onboarding, authentication, shop details management, and private licence document uploads.

> **Note:** One phone number belongs to one role (`CUSTOMER`, `SHOPKEEPER`, or `ADMIN`) for now.

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/shopkeeper/auth/register` | Public (`multipart/form-data`) | Register shopkeeper, shop, and optional licence documents |
| `POST` | `/shopkeeper/auth/login` | Public (5 req/min/IP) | Authenticate shopkeeper and return shop status |
| `POST` | `/shopkeeper/auth/refresh` | Public | Rotate refresh token |
| `POST` | `/shopkeeper/auth/logout` | `SHOPKEEPER` | Revoke current refresh session (`204`) |
| `GET` | `/shopkeeper/shop/me` | `SHOPKEEPER` | Get own shop details and current documents |
| `PUT` | `/shopkeeper/shop/documents/:type` | `SHOPKEEPER` | Upload or replace `SHOP_ACT_LICENCE` or `FSSAI_LICENCE` |
| `PATCH` | `/shopkeeper/shop/me` | `SHOPKEEPER` | Update shop details and licence metadata |
| `POST` | `/shopkeeper/shop/resubmit` | `SHOPKEEPER` | Resubmit `REJECTED` shop to `PENDING_REVIEW` |
| `GET` | `/shopkeeper/shop/documents/:type/file` | `SHOPKEEPER` | Stream own current licence document |

## Data Models

- `ShopkeeperProfile` (`shopkeeper_profiles`)
- `Shop` (`shops`)
- `ShopDocument` (`shop_documents`)

## Error Codes

- `VALIDATION_ERROR` (`400`), `DOCUMENTS_INCOMPLETE` (`400`)
- `INVALID_CREDENTIALS` (`401`), `INVALID_REFRESH_TOKEN` (`401`)
- `ACCOUNT_BLOCKED` (`403`), `SHOP_NOT_APPROVED` (`403`)
- `SHOP_NOT_FOUND` (`404`), `DOCUMENT_NOT_FOUND` (`404`)
- `PHONE_ALREADY_REGISTERED` (`409`), `FSSAI_ALREADY_REGISTERED` (`409`), `SHOP_ACT_ALREADY_REGISTERED` (`409`), `SHOP_LOCKED` (`409`), `INVALID_STATE_TRANSITION` (`409`)
- `FILE_TOO_LARGE` (`413`), `UNSUPPORTED_FILE_TYPE` (`415`)
- `ACCOUNT_LOCKED` (`423`)

## Catalogue & Shop Items Endpoints (`/api/v1/shopkeeper`, `APPROVED` shops only)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/shopkeeper/catalogue/categories` | `SHOPKEEPER` + `ApprovedShopGuard` | Active category tree only |
| `GET` | `/shopkeeper/catalogue/products` | `SHOPKEEPER` + `ApprovedShopGuard` | Active `MASTER` + own `SHOP_CUSTOM` products (`notInMyShop`, `myItem`, `referenceMrpPaise`) |
| `GET` | `/shopkeeper/shop/items` | `SHOPKEEPER` + `ApprovedShopGuard` | List shop items with product details |
| `POST` | `/shopkeeper/shop/items` | `SHOPKEEPER` + `ApprovedShopGuard` | Add item (`pricePaise <= mrpPaise`) |
| `POST` | `/shopkeeper/shop/items/bulk` | `SHOPKEEPER` + `ApprovedShopGuard` | Bulk add up to 100 items in one transaction |
| `PATCH` | `/shopkeeper/shop/items/:id` | `SHOPKEEPER` + `ApprovedShopGuard` | Update price, MRP, `inStock`, or `isListed` (`404` for other shops) |
| `POST` | `/shopkeeper/shop/products` | `SHOPKEEPER` + `ApprovedShopGuard` | Create `SHOP_CUSTOM` product (max 200 per shop) |
| `PATCH` | `/shopkeeper/shop/products/:id` | `SHOPKEEPER` + `ApprovedShopGuard` | Edit own `SHOP_CUSTOM` product |

- Additional models: `Category` (`categories`), `Product` (`products`), `ShopItem` (`shop_items`).
- Additional errors: `PRICE_ABOVE_MRP` (`422`), `ITEM_ALREADY_ADDED` (`409`), `CUSTOM_PRODUCT_LIMIT` (`409`), `DUPLICATE_PRODUCT` (`409`), `SHOP_ITEM_NOT_FOUND` (`404`), `PRODUCT_NOT_FOUND` (`404`).
