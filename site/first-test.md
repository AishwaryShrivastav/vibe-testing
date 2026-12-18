### TC-01 Compare checkout runs (P0)

```vibe
@base https://testing.tfgstudio.com/
@viewports 1440x900 390x844
@motion full reduce
open /
see #outcome "Payment failed"
click #previous
see #outcome "Order confirmed"
no-horizontal-scroll
```
