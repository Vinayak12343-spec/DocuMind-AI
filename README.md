# DocuMind AI

DocuMind AI helps people understand PDF documents. It extracts text, creates a Gemini summary, answers questions from matching passages with page references, and finds dates, eligibility rules, and required documents.

## Features

- Upload PDF files up to 10 MB.
- Extract selectable PDF text with PDF.js. English OCR is available for up to 20 scanned pages.
- Store PDFs in a private Supabase Storage bucket and extracted text in Supabase.
- Generate a short AI summary with page references.
- Ask questions and get answers based on matching PDF passages. If no supporting passage is found, DocuMind says so.
- Extract dates and deadlines, eligibility rules, and required documents with page references.
- Download a Markdown brief with the summary, extracted details, and the current answer with page references.
- Download a fictional sample PDF from the upload card to try the demo.

## Requirements

- Node.js 20.19 or newer, or Node.js 22.12 or newer.
- A Supabase project with the `public.documents` table and a private PDF bucket.
- Supabase Email sign-in enabled in the project’s Auth settings.
- A Gemini API key created in Google AI Studio.

## Project folders

- `src/` contains the React interface.
- `server/` contains the Express API, PDF extraction, Gemini calls, and Supabase access.
- `output/pdf/` contains the synthetic sample PDF linked from the interface.

## Setup

Install the frontend packages from the project root:

```powershell
npm install
```

Install the backend packages:

```powershell
cd server
npm install
```

Create a project-root `.env.local` from `.env.example` and fill in the Supabase URL and **publishable** key:

```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_KEY=your-supabase-publishable-key
VITE_API_URL=http://127.0.0.1:5001
```

This key is safe for browser use; do not put the Supabase secret/service-role key here.

Before starting the app, open the Supabase SQL Editor and run [`server/migrations/001_private_document_ownership.sql`](server/migrations/001_private_document_ownership.sql). It adds an `owner_id` column to the existing documents table and adds private per-user database and Storage policies. It does not recreate the table or add public access policies.

In Supabase Authentication settings, enable Email sign-in and set the local Site URL to `http://localhost:5173`. If email confirmation is enabled, new users must confirm their email before signing in.

Create `server/.env` by copying `server/.env.example`, then fill in the values:

```env
SUPABASE_URL=your-supabase-project-url
SUPABASE_KEY=your-supabase-publishable-key
SUPABASE_SECRET_KEY=your-server-only-supabase-secret-key
SUPABASE_STORAGE_BUCKET=documents-private
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=5001
CLIENT_ORIGIN=http://localhost:5173
```

Keep `server/.env` private. Never put the Supabase secret key or Gemini API key in React code, and never commit `.env` files.

The existing `public.documents` table needs these columns: `id` (UUID), `file_name` (TEXT), `file_type` (TEXT), `file_size` (BIGINT), `extracted_text` (TEXT), `summary` (TEXT), and `created_at` (TIMESTAMPTZ). The migration adds `owner_id`. The app expects a private Storage bucket named `documents-private` that accepts only `application/pdf` files up to 10 MB. New PDFs are stored under a per-user folder in that bucket.

Rows created before the ownership migration have no owner and will not appear in signed-in libraries. Re-upload any documents you still need after completing setup.

## Run locally

Open two terminals from the project root.

Terminal 1, start the backend:

```powershell
cd server
npm run dev
```

Terminal 2, start the frontend:

```powershell
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Keep both terminals open while using the app. The backend runs on port 5001.

## Demo walkthrough

1. Download the synthetic sample PDF from the upload card and select it.
2. Click **Upload PDF** and wait for the text extraction message.
3. Choose the uploaded file, then click **Create AI summary**.
4. Ask **“When does the application close?”** and check the page reference.
5. Ask **“What is the grant amount?”** to see the not-found response.
6. Click **Extract dates and requirements** to see the deadline, eligibility rules, and documents to submit.
7. Click **Download document brief** to save the results as a Markdown file.

Use the fictional sample or other public/synthetic PDFs for demos. Do not upload confidential or personal documents.

## Checks

Build the frontend for production:

```powershell
npm run build
```

Check Supabase connectivity in a browser while the backend is running:

```text
http://127.0.0.1:5001/test-supabase
```

## Prepare an online demo

The repository includes `render.yaml` for the Express API and `vercel.json` for the React single-page app. These files prepare the two services; they do not publish the project by themselves.

1. Put this project in a GitHub repository, then create the API service from that repository using Render's Blueprint flow. Keep the secret values in the Render Dashboard when prompted. Use the Supabase publishable key for `SUPABASE_KEY`, and the server-only secret/service-role key for `SUPABASE_SECRET_KEY`.
2. Set `CLIENT_ORIGIN` temporarily to `http://localhost:5173` while creating the API service. Copy the API's public HTTPS URL after it starts.
3. Import the same repository into Vercel. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` (publishable key only), and `VITE_API_URL` (the API URL from step 2), then deploy the frontend.
4. Copy the Vercel site URL. Update Render's `CLIENT_ORIGIN` to that exact URL with no trailing slash, then restart or redeploy the API.
5. In Supabase Authentication URL settings, set the Site URL to the Vercel URL and add it to the allowed redirect URLs. Keep `http://localhost:5173` in the redirect list for local development.
6. Test sign-in, upload, summary, question answering, and deletion using only the synthetic demo PDF.

The frontend needs only the Supabase URL, Supabase publishable key, and API URL. Keep Gemini and Supabase server-only keys in Render's environment settings. Check the hosting providers' current account requirements and pricing before publishing; involve a parent or guardian if an account or payment approval is needed.

## Privacy and hosting

PDFs are stored in a private Supabase bucket. The API checks each signed-in user and limits document queries and storage paths to that user. The SQL migration also adds authenticated-only RLS policies. DocuMind sends extracted text to Google Gemini for AI summaries, answers, and information extraction. PDF preview links are temporary and expire after five minutes.

The current backend binds to `127.0.0.1` for local demos. A public deployment also needs its own HTTPS hosting, production CORS origin, and secure server-only environment variables.
