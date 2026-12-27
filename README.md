# Jaanu's Farm - Fresh Milk Delivery App

A React, TypeScript, and Vite web application rewritten from the original Flutter project. Preserves the full customer ordering experience, live delivery tracking, location picker, and admin dashboard.

## Features

- **Splash & Onboarding**: Animated intro screen (`Milk.json` via Lottie) routing to Login or Home.
- **Authentication**: Email/password login, customer sign-up with OTP verification (test code `123456`), and admin login (`admin` / `admin123`).
- **Shop & Catalog**: Location header with GPS refresh, debounced search, category filters (`Milk`, `Curd`, `Paneer`, `Ghee`, `Cheese`), bestseller cards (`Cow Milk`, `Buffalo Milk`, `Organic Milk`, `Paneer`), shimmer loading state, quantity steppers, and floating cart bar.
- **Checkout & Cart**: Delivery address selection, item quantity adjustments, payment method selection (`UPI`, `Card`, `Net Banking`, `COD`), itemized bill (`₹15` delivery fee + `₹2` handling charge), simulated payment flow, and order confirmation modal.
- **My Orders**: `Active`, `Delivered`, and `Cancelled` tabs with status labels and direct tracking links.
- **Live Delivery Tracking**: Interactive Leaflet map showing customer and delivery partner pins, OSRM driving route polyline with ETA/distance calculation, 4-step delivery stepper, and real-time sync.
- **Location Picker**: Interactive Leaflet map with click-to-pin, browser geolocation, and Nominatim address autocomplete.
- **Profile Management**: Manage saved delivery addresses and payment methods (persisted locally).
- **Admin Dashboard**: Real-time order metrics, status advancement (`Placed` → `Processing` → `Picked Up` → `On the Way` → `Delivered`), map preview, browser GPS broadcasting, and user management screen.

## Getting Started

```bash
npm install
npm run dev
```

The development server listens on `http://0.0.0.0:3000`.

### Optional Firebase Configuration

By default, the app uses a reactive `localStorage` + `BroadcastChannel` store so orders, users, and live GPS updates work immediately across tabs without external keys. To connect to your own Firebase project (Auth + Realtime Database), copy `.env.example` to `.env` and populate the `VITE_FIREBASE_*` variables.

## Tech Stack

- React 18 & TypeScript
- Vite 6 & Tailwind CSS v4
- Leaflet (OpenStreetMap), OSRM routing, Nominatim geocoding
- Lottie (`lottie-react`)
- Lucide React icons
- Optional Firebase Web SDK (Auth + Realtime Database)

## Notes & Limitations

- Payment processing in `CartScreen` / `AppContext` is a simulated delay placeholder (`TODO`: integrate Razorpay/Stripe and server-side verification for production).
- Partner GPS broadcasting relies on the browser Geolocation API (`navigator.geolocation.watchPosition`), which requires user permission and HTTPS in production.
