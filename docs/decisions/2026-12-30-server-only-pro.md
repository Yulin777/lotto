# Pro comes from the server only (2026-12-30)

Pro is derived from the server subscription row alone. The local `subscriptionStore` was deleted, so a device flag can no longer grant Pro (#38). A cached value is still shown while the server answer loads, but it can never turn Pro on by itself.
