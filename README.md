# Digital Studio

A responsive React + TypeScript website and role-based administration dashboard for a Sri Lankan digital services business.

## Requirements

- Node.js 20+
- A Firebase project with Authentication (Email/Password), Cloud Firestore, Cloud Storage, and Cloud Functions enabled
- Firebase CLI for deployment and owner initialization

## Local setup

1. Install the frontend and Cloud Functions dependencies with `npm install` and `npm install --prefix functions`.
2. Create `.env.local` from `.env.example` and enter the Firebase **web app** configuration. These values identify the Firebase project; never put service-account credentials in this file.
3. Run `npm run dev`.
4. Configure Firebase CLI with `firebase login` and `firebase use <project-id>`.
5. Deploy rules and functions with `firebase deploy --only firestore:rules,storage,functions`.
6. Configure a primary owner using the secure process below.

The public content pages query Firestore and show clear empty states until content has been added. No customer accounts, testimonials, enquiries, or fabricated reviews are preloaded. Services, pricing and explicitly labeled sample portfolio projects can be added from the dashboard after an owner has been initialized.

## First-owner initialization

Never make the first registrant an owner. First, create the intended owner's account through the normal registration screen, verify its email in Firebase Authentication, and copy its immutable Firebase Auth UID from the Firebase console. Then run the trusted, server-side initialization script from a controlled environment:

```sh
export GOOGLE_APPLICATION_CREDENTIALS="/secure/path/to/firebase-admin-service-account.json"
export FIREBASE_PROJECT_ID="your-firebase-project-id"
export PRIMARY_OWNER_UID="the-verified-auth-uid"
npm run initialize-owner
```

Keep the service-account file outside this repository, restrict access to it, and remove it from the shell environment after use. The script refuses to run without all three values and will only grant the OWNER claim to the explicitly configured UID. The primary owner UID is also configured as a Cloud Functions environment parameter; owner-management functions reject attempts to demote, deactivate, or delete that account.

After initialization, sign out and back in (or refresh the ID token) to receive the owner claim. Create administrators from **Manage Administrators** in the owner dashboard. Role and account status are custom claims issued only by trusted Cloud Functions; user profile writes from clients are denied.

## Firebase security model

- Public Firestore reads are restricted to enabled services, pricing packages, portfolio projects, and public website settings.
- Customers can read only their own profile and enquiries. Enquiries are written through a validated, rate-limited callable function.
- Content writes require an active ADMIN or OWNER custom claim. Only the OWNER may read/manage user profiles, update roles/status, and write settings.
- Cloud Functions verify Firebase Authentication context and claims before privileged operations. Never expose an Admin SDK credential in the browser.
- Storage rules allow public reads of service/portfolio images only while the matching Firestore content is enabled; content managers must be active admins.

## Build and deployment

```sh
npm run build
firebase deploy
```

`firebase.json` configures Firebase Hosting to serve the SPA with a route fallback. Production features that require a deployed Firebase project cannot be exercised without project credentials and deployed services.
