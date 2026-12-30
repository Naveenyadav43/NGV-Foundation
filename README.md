# NGV Foundation (నరాల గంగయ్య వెంకమ్మ ఫౌండేషన్)

Full-stack website for **Narala Gangaiah Venkamma Foundation** built with:
- **Frontend:** HTML, CSS, JavaScript (bilingual Telugu / English, responsive, lightbox gallery, contact/volunteer form, Admin Panel)
- **Backend:** Node.js + Express (`backend/server.js`) with JWT Admin auth & image uploads (`multer`)
- **Database:** MySQL (`database/schema.sql`)

---

## Project Structure

```text
NGV-Foundation/
├── frontend/
│   ├── index.html      # Main public website
│   ├── admin.html      # Admin login & dashboard
│   ├── styles.css      # Responsive styling
│   ├── app.js          # Language toggle, dynamic gallery, lightbox, contact form
│   ├── admin.js        # Admin login, photo upload/delete, message management
│   └── images/         # Logo, hero photos, icons, and initial gallery photos
├── backend/
│   ├── server.js       # Express API + static file server
│   ├── db.js           # MySQL connection pool
│   ├── seed-admin.js   # Creates/updates the admin account from .env
│   ├── uploads/        # Uploaded gallery images (ignored by git)
│   ├── package.json
│   └── .env.example    # Copy to .env and fill in your credentials
├── database/
│   └── schema.sql      # MySQL database, tables & initial 4 gallery photo seeds
├── .gitignore
└── README.md
```

---

## Setup & Run Locally

### 1. Create the MySQL Database
Start your MySQL service, then run:
```bash
mysql -u root -p < database/schema.sql
```
*(Or open `database/schema.sql` in MySQL Workbench and execute it.)*

### 2. Configure Backend Environment
```bash
cd backend
copy .env.example .env
```
Edit `backend/.env` with your MySQL password, a random `JWT_SECRET`, and your desired `ADMIN_USERNAME` / `ADMIN_PASSWORD`.

### 3. Install Dependencies & Create Admin Account
```bash
npm install
npm run seed-admin
```

### 4. Start the Server
```bash
npm start
```
- Website: `http://localhost:3002`
- Admin Panel: `http://localhost:3002/admin.html`

> **Note:** Even if MySQL is temporarily stopped, the public homepage still displays the 4 built-in field photos automatically.

---

## API Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check server & MySQL status |
| `GET` | `/api/gallery` | Public | List gallery photos |
| `POST` | `/api/messages` | Public | Submit contact / volunteer message |
| `POST` | `/api/admin/login` | Public | Admin login (returns JWT) |
| `GET` | `/api/admin/messages` | Admin | View submitted messages |
| `DELETE` | `/api/admin/messages/:id` | Admin | Delete a message |
| `POST` | `/api/admin/gallery` | Admin | Upload new gallery photo (`multipart/form-data`) |
| `DELETE` | `/api/admin/gallery/:id` | Admin | Delete a gallery photo |

---

## Push to GitHub

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```
*(Make sure `backend/.env` and `backend/node_modules/` remain untracked — they are already ignored in `.gitignore`.)*
