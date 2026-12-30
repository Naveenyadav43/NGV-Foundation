# NGV Foundation (నరాల గంగయ్య వెంకమ్మ ఫౌండేషన్)

Public full-stack website for **Narala Gangaiah Venkamma Foundation**:
- **Frontend (Vercel):** HTML, CSS, JavaScript (`frontend/`) — bilingual Telugu / English, responsive, lightbox gallery, contact/volunteer form, Admin Panel
- **Backend (Render):** Node.js + Express (`backend/`) — JWT admin auth, REST API, Supabase Storage photo uploads
- **Database (Supabase):** PostgreSQL (`database/schema.sql`) + Storage bucket (`gallery`)

---

## Public Deployment Guide (Free Tier)

### Step 1: Set Up Supabase (Database + Photo Storage)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `database/schema.sql`, and click **Run**.
3. Open **Storage → New bucket**, name it **`gallery`**, and turn on **Public bucket**.
4. Copy these 3 values from Supabase:
   - `DATABASE_URL` (**Connect → Session pooler** connection string recommended for Render)
   - `SUPABASE_URL` (**Project Settings → API**)
   - `SUPABASE_SERVICE_ROLE_KEY` (**Project Settings → API**, keep this secret!)

### Step 2: Push Code to GitHub
```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy Backend on Render
1. Go to [render.com](https://render.com) → **New → Web Service** (or **Blueprint** using `render.yaml`).
2. Connect your GitHub repo and set **Root Directory** to `backend`.
3. Add these environment variables on Render:
   - `DATABASE_URL`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET` = `gallery`
   - `JWT_SECRET` (any long random string)
   - `ADMIN_USERNAME` = `admin`
   - `ADMIN_PASSWORD` (your chosen admin password)
   - `CORS_ORIGIN` = your Vercel URL (e.g. `https://ngv-foundation.vercel.app`)
4. Deploy and copy your live Render URL (e.g. `https://ngv-foundation-api.onrender.com`).
5. Create your admin user once from Render's **Shell** tab (or locally with `backend/.env` set):
   ```bash
   npm run seed-admin
   ```

### Step 4: Deploy Frontend on Vercel
1. Edit `frontend/config.js` and set your Render backend URL:
   ```js
   window.NGV_API_BASE = "https://ngv-foundation-api.onrender.com";
   ```
   Commit & push to GitHub.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repo.
3. Set **Root Directory** to `frontend` and click **Deploy**.
4. Add the live Vercel URL to `CORS_ORIGIN` on Render and redeploy Render if needed.

---

## Run Locally
```bash
cd backend
copy .env.example .env   # fill in DATABASE_URL, JWT_SECRET, ADMIN_PASSWORD
npm install
npm run seed-admin
npm start
```
- Website: `http://localhost:3002`
- Admin Panel: `http://localhost:3002/admin.html`

> Even without `DATABASE_URL` set locally, the public homepage still displays the 4 built-in field photos.
