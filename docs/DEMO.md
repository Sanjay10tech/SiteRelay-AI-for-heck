# SiteRelay AI in 90 seconds

Open the full application. On the animated sign-in screen, select **Explore demo** to start with the fictional workspace. A new account opens an empty workspace. For a repeat run, use **Settings → Reset demo**. The two locations, rates and shipment below are examples.

| Time | Show | Say |
| --- | --- | --- |
| 0–15 s | Select Parkview Villas on the map and review the steel route. | “Ek site par steel extra hai. Doosri site 80 rods kharidne wali hai. Inhi 80 rods ko bhejkar, freight ke baad ₹56,430 bach sakte hain.” |
| 15–30 s | Approve the transfer and dispatch it. Choose **Delivery QR → Save QR**. | “Truck nikalte hi source ka stock kam ho gaya. Ab dekhiye receiving site par kya hota hai.” |
| 30–50 s | Choose **Scan delivery QR**. Upload the saved code. Enter **70** under actual quantity and choose **Report shortage**. | “80 nikli thi, 70 mili. Sirf 70 credit hongi. ₹7,200 ka farak hai. Jab tak team check nahi karegi, freight payment ruki rahegi.” |
| 50–65 s | Open **Field tools**. Select the delivery alert. Enter **6** recovered units and the note **Recount at gate**. Close the review. | “Recount mein 6 aur mili. Ab 76 credit hui hain aur 4 ka loss record mein hai.” |
| 65–80 s | Open **Field tools → Return trucks**. Show the example ₹24/km return rate. | “Tiles le jaane wala truck waapas pipes la sakta hai. Carrier is rate par maan jaaye to ₹432 aur bachenge.” |
| 80–90 s | Open **Demand & delays** and then **Suppliers**. | “Sasta supplier kabhi der se pahunchta hai. Supervisor rate aur delivery time saath dekh sakta hai.” |

## Useful follow-ups

- Choose **Field tools → Voice update**. Select Parkview Villas and TMT steel. Say “खराब अठारह” or type it. Preview the change before saving. To reproduce the original ₹7,200 change in planned savings, start from a reset demo without the dispatched shipment.
- Choose **Photo count → Try sample pipes**. Toggle a marker, then reset the count. Real photos work best with every pipe end visible or with gaps between bags.
- Under **Check a bill**, paste the three lines below. The catalog rate and subtotal both trigger review. These alerts call for a human check.

```text
Bill F-1002
OPC cement 53 grade 25 bags @ 600
Subtotal 9900
```

- Ask **कितनी बचत होगी?** in Site Manager. Any completed delivery and any unsent proposal belong to separate totals. The overview shows potential savings.
- Use an account with the appropriate services configured before demonstrating Claude or Stripe test checkout. Label the local parser, test payment and sample data accurately.

## No connection at the venue

Open **SiteRelay-Login-Demo.html** in a browser. Select **Sign in** with the sample credentials already filled in, or select **Explore demo**. Under **QR delivery**, move the receipt slider between 70 and 80. Show the shipping cost comparison and demand estimates. Under **Material plan** select the truck between Parkview Villas and Metro Square, then choose **Back to plan**. Tap **+10** to simulate 18 damaged rods. Estimated savings fall by ₹7,200. Use **Reset** to start over.

The HTML has read-only examples of the field workflows. It contains a non-redeemable QR illustration, precomputed sample answers, a sample transcript, two local image analyses, and 120 planning scenarios. Use the full application for microphone input, arbitrary questions, uploads, QR matching, account data and transactions.
