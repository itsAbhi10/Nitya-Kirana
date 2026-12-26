# Admin Module

Admin authentication and shop onboarding review (list, inspect, download documents, approve, reject).

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/admin/auth/login` | Public (5 req/min/IP) | Authenticate admin |
| `POST` | `/admin/auth/refresh` | Public | Rotate admin refresh token |
| `POST` | `/admin/auth/logout` | `ADMIN` | Revoke current admin refresh session (`204`) |
| `GET` | `/admin/dashboard/summary` | `ADMIN` | Shop status counts, customer totals, oldest pending shop |
| `GET` | `/admin/customers` | `ADMIN` | Paginated customer list (search, newest first, masked phone) |
| `GET` | `/admin/shops` | `ADMIN` | List shops (`status` default `PENDING_REVIEW`, `search`, paginated) |
| `GET` | `/admin/shops/:id` | `ADMIN` | Get full shop, owner, licence, document & review history details |
| `GET` | `/admin/shops/:id/documents/:documentId/file` | `ADMIN` | Stream shop document (`X-Content-Type-Options: nosniff`) |
| `POST` | `/admin/shops/:id/approve` | `ADMIN` | Approve `PENDING_REVIEW` shop (`shopActVerified` & `fssaiVerified` required) |
| `POST` | `/admin/shops/:id/reject` | `ADMIN` | Reject `PENDING_REVIEW` shop with reason |
| `POST` | `/admin/shops/:id/suspend` | `ADMIN` | Suspend `APPROVED` shop with reason |
| `POST` | `/admin/shops/:id/reactivate` | `ADMIN` | Reactivate `SUSPENDED` shop back to `APPROVED` |

## Data Models

- `User` (`users`, `role = ADMIN`)
- `Shop` (`shops`)
- `ShopDocument` (`shop_documents`)
- `ShopReviewEvent` (`shop_review_events`, append-only audit trail)

## Error Codes

- `VALIDATION_ERROR` (`400`), `DOCUMENTS_INCOMPLETE` (`400`)
- `INVALID_CREDENTIALS` (`401`), `INVALID_REFRESH_TOKEN` (`401`)
- `ACCOUNT_BLOCKED` (`403`), `FORBIDDEN` (`403`)
- `SHOP_NOT_FOUND` (`404`), `DOCUMENT_NOT_FOUND` (`404`)
- `INVALID_STATE_TRANSITION` (`409`)
- `ACCOUNT_LOCKED` (`423`)

## Catalogue Endpoints (`/api/v1/admin/catalogue`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/admin/catalogue/categories` | `ADMIN` | Full category tree (including inactive) with product counts |
| `POST` | `/admin/catalogue/categories` | `ADMIN` | Create top-level or sub-category (max depth 2) |
| `PATCH` | `/admin/catalogue/categories/:id` | `ADMIN` | Update name, description, sortOrder, or `isActive` |
| `POST` | `/admin/catalogue/categories/import` | `ADMIN` (`multipart/form-data`) | Import categories CSV (`dryRun` default `true`) |
| `GET` | `/admin/catalogue/products` | `ADMIN` | Search/filter products (`search`, `categoryId`, `status`, `source`, `taxVerified`, `dietType`) |
| `GET` | `/admin/catalogue/products/:id` | `ADMIN` | Get product details |
| `POST` | `/admin/catalogue/products` | `ADMIN` | Create `MASTER` product |
| `PATCH` | `/admin/catalogue/products/:id` | `ADMIN` | Update product (resets `taxVerified` if HSN/GST changes) |
| `POST` | `/admin/catalogue/products/:id/activate` | `ADMIN` | Activate product |
| `POST` | `/admin/catalogue/products/:id/deactivate` | `ADMIN` | Deactivate product |
| `PUT` | `/admin/catalogue/products/:id/image` | `ADMIN` (`multipart/form-data`) | Upload product image (JPG/PNG/WebP <= 2 MB -> WebP thumb & medium) |
| `POST` | `/admin/catalogue/products/:id/verify-tax` | `ADMIN` | Verify tax (`409 TAX_DETAILS_MISSING` if HSN or GST missing) |
| `POST` | `/admin/catalogue/products/import` | `ADMIN` (`multipart/form-data`) | Import master products CSV (`dryRun` default `true`) |
| `GET` | `/admin/catalogue/custom-products` | `ADMIN` | List shop custom products with owning shop details |

### CSV Import Format
- UTF-8 (BOM stripped), max 2 MB, max 5,000 rows, all-or-nothing transaction.
- **Categories CSV**: `code,name,description,sort_order`
- **Products CSV**: `code,name,category,subcategory,brand,description,pack_quantity,pack_unit,diet_type,sold_loose_candidate,reference_mrp_paise,barcode,hsn_code,gst_rate_percent`
- Additional models: `Category` (`categories`), `Product` (`products`).
