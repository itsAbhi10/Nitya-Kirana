# Customer Module

Customer-facing authentication, profile management, and home dashboard.

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/customer/auth/register` | Public | Register a new customer (`User` + `CustomerProfile`) |
| `POST` | `/customer/auth/login` | Public (5 req/min/IP) | Authenticate customer and create a `Session` |
| `POST` | `/customer/auth/refresh` | Public | Rotate refresh token and revoke previous `Session` |
| `POST` | `/customer/auth/logout` | Authenticated | Revoke the provided `Session` (`204`) |
| `GET` | `/customer/profile/me` | `CUSTOMER` | Fetch authenticated customer profile |
| `PATCH` | `/customer/profile/me` | `CUSTOMER` | Update `fullName` / `email` |
| `GET` | `/customer/dashboard` | `CUSTOMER` | Customer home dashboard summary |

## Data Models

- `User` (`users`): shared identity table (`id`, `phone`, `password_hash`, `role`, `status`, `failed_login_count`, `locked_until`, `last_login_at`)
- `CustomerProfile` (`customer_profiles`): customer profile (`id`, `user_id`, `full_name`, `email`)
- `Session` (`sessions`): refresh token sessions (`id`, `user_id`, `refresh_token_hash`, `expires_at`, `revoked_at`, `replaced_by_session_id`, `user_agent`, `ip`)

## Error Codes

- `VALIDATION_ERROR` (`400`)
- `UNAUTHORIZED` (`401`)
- `INVALID_CREDENTIALS` (`401`)
- `INVALID_REFRESH_TOKEN` (`401`)
- `FORBIDDEN` (`403`)
- `ACCOUNT_BLOCKED` (`403`)
- `PROFILE_NOT_FOUND` (`404`)
- `PHONE_ALREADY_REGISTERED` (`409`)
- `EMAIL_ALREADY_IN_USE` (`409`)
- `ACCOUNT_LOCKED` (`423`)
