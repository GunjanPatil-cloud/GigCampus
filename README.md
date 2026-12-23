# 🎓 GigCampus

### Turning Student Skills into Real Opportunities.

**GigCampus** is a student-focused freelancing and micro-gig platform designed to connect college students with real opportunities to showcase their skills, offer services, collaborate on projects, and earn through freelance work.

The goal is to help students gain practical experience, build their portfolios, and turn their skills into opportunities — all within a student-friendly ecosystem.

---

## 🚀 About the Project

Many college students have valuable skills but struggle to find opportunities to apply them, gain experience, or earn independently.

GigCampus aims to bridge this gap by creating a platform where:

- Students can discover freelance gigs and micro-tasks.
- Skilled students can offer services to others.
- Clients can find student talent for their requirements.
- Students can build portfolios through practical work.
- College communities can connect and collaborate.

## ✨ Planned Features

- **Student Profiles:** Showcase skills, experience, and portfolios.
- **Gig Marketplace:** Discover and explore freelance opportunities.
- **Service Listings:** Allow students to offer their skills and services.
- **Project Collaboration:** Connect students with potential collaborators.
- **Gig Management:** Manage posted gigs and project requirements.
- **User Authentication:** Secure user registration and login.
- **Student-Focused Experience:** A marketplace designed around college students and their needs.

*Feature availability may vary as development progresses.*

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| TypeScript | Type-safe development |
| Vite | Development and build tooling |
| Express.js | Backend server |
| Firebase | Authentication and backend services |
| Tailwind CSS | Styling |
| Lucide React | Icons |

## 📂 Project Setup

### Prerequisites

- Node.js
- npm
- Firebase project credentials (if required by the configured application)
- Gemini API key (if using the Gemini integration)

### 1. Clone the Repository

```bash
git clone https://github.com/GunjanPatil-cloud/gigcampus.git
```

### 2. Navigate to the Project

```bash
cd gigcampus
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the project root and use `.env.example` as the complete variable reference:

```env
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
FIREBASE_PROJECT_ID=your_project_id
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
GEMINI_API_KEY=
```

Never commit `.env.local` or real secrets. Firebase web configuration is loaded from environment variables at build time.

### 5. Start the Development Server

```bash
npm run dev
```

The application will run locally using the configured development server.

## 📌 Project Status

**Currently in development.**

GigCampus is being developed with the vision of making freelancing and skill-based opportunities more accessible to college students.

## 🔮 Future Scope

- Student verification using college email IDs.
- Ratings and reviews.
- Secure payment integration.
- Real-time messaging.
- Advanced gig search and filtering.
- Skill-based recommendations.
- Portfolio and achievement tracking.
- Community and campus-based opportunities.

## 🤝 Contributing

Contributions, suggestions, and feedback are welcome.

1. Fork the repository.
2. Create a new branch.
3. Make your changes.
4. Submit a pull request.

## 👨‍💻 Author

**Gunjan Patil**

- GitHub: [@GunjanPatil-cloud](https://github.com/GunjanPatil-cloud)

---

<p align="center">
  <b>GigCampus — Where Student Skills Meet Real Opportunities.</b>
</p>
