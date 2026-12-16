from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.activity_logs.models import ActivityLog
from apps.calendars.models import CalendarEvent
from apps.chat.models import ProjectMessage
from apps.collaborations.models import Collaboration, Recommendation
from apps.core.auth import hash_password
from apps.notifications.models import Notification
from apps.portfolios.models import Portfolio
from apps.projects.models import Project
from apps.projects.services import sync_project_categories, sync_project_skills
from apps.ratings.models import ProjectRating
from apps.users.models import CollabUser
from apps.users.services import sync_user_skills


class Command(BaseCommand):
    help = "Seed database with idempotent demo data matching DPPL Collab-in."

    def handle(self, *args, **options):
        now = timezone.now()
        demo_pw = hash_password("password123")

        users_spec = [
            {
                "nama_lengkap": "Dimas Pratama",
                "username": "dimas_pratama",
                "email": "dimas@collabin.dev",
                "institusi": "Telkom University",
                "posisi_saat_ini": "Mobile & Web Developer",
                "bio": "Developer yang suka membangun produk kolaboratif open-source.",
                "skills": ["Mobile Development", "Flutter", "Next.js", "TypeScript"],
                "lokasi": "Bandung",
                "whatsapp": "081234567891",
                "instagram": "dimas.collabin",
                "linkedin": "dimas-pratama",
                "github": "dimas-dev",
                "website": "https://dimas.collabin.dev",
            },
            {
                "nama_lengkap": "Rina Aulia",
                "username": "rina_aulia",
                "email": "rina@collabin.dev",
                "institusi": "Telkom University",
                "posisi_saat_ini": "UI/UX Designer",
                "bio": "UI/UX designer, fokus di riset pengguna & design system.",
                "skills": ["UI/UX Design", "Figma", "Design System"],
                "lokasi": "Bandung",
                "whatsapp": "081234567892",
                "instagram": "rina.design",
                "linkedin": "rina-aulia",
                "github": "rina-uiux",
            },
            {
                "nama_lengkap": "Bagas Saputra",
                "username": "bagas_saputra",
                "email": "bagas@collabin.dev",
                "institusi": "Institut Teknologi Bandung",
                "posisi_saat_ini": "Backend Engineer",
                "bio": "Backend engineer (Python Django & Go).",
                "skills": ["Backend Development", "Django", "PostgreSQL", "API"],
                "lokasi": "Jakarta",
                "whatsapp": "081234567893",
                "instagram": "bagas.dev",
                "linkedin": "bagas-saputra",
                "github": "bagas-backend",
            },
            {
                "nama_lengkap": "Salsa Nabila",
                "username": "salsa_nabila",
                "email": "salsa@collabin.dev",
                "institusi": "Universitas Indonesia",
                "posisi_saat_ini": "Data Scientist",
                "bio": "Data scientist, tertarik di NLP & computer vision.",
                "skills": ["Data Science", "Machine Learning", "Python"],
                "lokasi": "Depok",
                "whatsapp": "081234567894",
                "instagram": "salsa.ai",
                "linkedin": "salsa-nabila",
                "github": "salsa-ml",
            },
            {
                "nama_lengkap": "Fajar Hidayat",
                "username": "fajar_hidayat",
                "email": "fajar@collabin.dev",
                "institusi": "Universitas Gadjah Mada",
                "posisi_saat_ini": "Fullstack & DevOps Engineer",
                "bio": "Fullstack developer, suka ngoprek Cloud & CI/CD.",
                "skills": ["Fullstack Development", "DevOps", "Cloud", "Docker"],
                "lokasi": "Yogyakarta",
                "whatsapp": "081234567895",
                "instagram": "fajar.cloud",
                "linkedin": "fajar-hidayat",
                "github": "fajar-ops",
            },
        ]

        users = {}
        for idx, spec in enumerate(users_spec):
            avatar = f"https://ui-avatars.com/api/?name={spec['nama_lengkap'].replace(' ', '+')}&background=F7941D&color=fff&size=256"
            user, created = CollabUser.objects.get_or_create(
                email=spec["email"],
                defaults={
                    "nama_lengkap": spec["nama_lengkap"],
                    "username": spec["username"],
                    "password": demo_pw,
                    "provider": "manual",
                    "is_verified": True,
                    "profile_picture": avatar,
                    "institusi": spec["institusi"],
                    "posisi_saat_ini": spec["posisi_saat_ini"],
                    "bio": spec["bio"],
                    "lokasi": spec["lokasi"],
                    "whatsapp": spec["whatsapp"],
                    "instagram": spec.get("instagram"),
                    "linkedin": spec.get("linkedin"),
                    "github": spec.get("github"),
                    "website": spec.get("website"),
                },
            )
            if created or not user.keahlian:
                sync_user_skills(user, spec["skills"])
            users[f"u{idx + 1}"] = user

        u1, u2, u3, u4, u5 = users["u1"], users["u2"], users["u3"], users["u4"], users["u5"]

        projects_spec = [
            {
                "key": "p1",
                "owner": u1,
                "title": "Aplikasi Bank Sampah Digital",
                "description": "Platform digital untuk mencatat setoran bank sampah warga, konversi poin, dan penukaran saldo. Membutuhkan UI/UX designer dan backend Django.",
                "status": "OPEN",
                "visibility": "PUBLIC",
                "categories": ["Web Dev", "UI/UX Design"],
                "skills": ["UI/UX Design", "Django", "Next.js"],
                "repo": "https://github.com/collabin-demo/bank-sampah",
                "img": "https://picsum.photos/seed/collabin1/800/500",
                "deadline": now + timedelta(days=21),
            },
            {
                "key": "p2",
                "owner": u1,
                "title": "Dashboard Monitoring IoT Kebun",
                "description": "Dashboard web untuk memantau sensor kelembapan tanah dan suhu pada kebun hidroponik kampus secara real-time.",
                "status": "NOT OPEN",
                "visibility": "PUBLIC",
                "categories": ["IoT", "Web Dev"],
                "skills": ["IoT", "Next.js", "Python"],
                "repo": "https://github.com/collabin-demo/iot-kebun",
                "img": "https://picsum.photos/seed/collabin2/800/500",
                "deadline": now + timedelta(days=45),
            },
            {
                "key": "p3",
                "owner": u2,
                "title": "Redesign Website Himpunan",
                "description": "Redesign total website himpunan mahasiswa: riset pengguna, wireframe, hingga prototipe high-fidelity.",
                "status": "COMPLETED",
                "visibility": "PUBLIC",
                "categories": ["UI/UX Design", "Web Dev"],
                "skills": ["Figma", "UI/UX Design", "React"],
                "repo": "https://github.com/collabin-demo/redesign-hima",
                "img": "https://picsum.photos/seed/collabin3/800/500",
                "deadline": now - timedelta(days=3),
            },
            {
                "key": "p4",
                "owner": u3,
                "title": "API Marketplace UMKM",
                "description": "REST API untuk marketplace UMKM lokal (produk, keranjang, pembayaran). Butuh frontend web & UI designer.",
                "status": "OPEN",
                "visibility": "PUBLIC",
                "categories": ["Backend", "Web Dev"],
                "skills": ["Django", "PostgreSQL", "API"],
                "repo": "https://github.com/collabin-demo/api-umkm",
                "img": "https://picsum.photos/seed/collabin4/800/500",
                "deadline": now + timedelta(days=30),
            },
            {
                "key": "p5",
                "owner": u4,
                "title": "Deteksi Penyakit Daun Padi",
                "description": "Model computer vision untuk mendeteksi penyakit daun padi dari foto, lalu di-deploy ke aplikasi web.",
                "status": "OPEN",
                "visibility": "PUBLIC",
                "categories": ["Data & AI", "Backend"],
                "skills": ["Machine Learning", "Python", "Backend Development"],
                "repo": "https://github.com/collabin-demo/daun-padi-ai",
                "img": "https://picsum.photos/seed/collabin5/800/500",
                "deadline": now + timedelta(days=60),
            },
            {
                "key": "p6",
                "owner": u5,
                "title": "Sistem Antrian Klinik Kampus",
                "description": "Sistem antrian online klinik kampus dengan notifikasi langsung ke pasien dan rekap kunjungan.",
                "status": "HOLD",
                "visibility": "PUBLIC",
                "categories": ["Web Dev", "DevOps & Cloud"],
                "skills": ["Fullstack Development", "Cloud", "Docker"],
                "repo": "https://github.com/collabin-demo/antrian-klinik",
                "img": "https://picsum.photos/seed/collabin6/800/500",
                "deadline": now + timedelta(days=10),
            },
        ]

        projects = {}
        for ps in projects_spec:
            proj, created = Project.objects.get_or_create(
                user=ps["owner"],
                title=ps["title"],
                defaults={
                    "description": ps["description"],
                    "status": ps["status"],
                    "visibility": ps["visibility"],
                    "repository_link": ps["repo"],
                    "file_url": ps["img"],
                    "deadline": ps["deadline"],
                },
            )
            if created or not proj.categories.exists():
                sync_project_categories(proj, ps["categories"])
            if created or not proj.project_skills.exists():
                sync_project_skills(proj, ps["skills"])
            projects[ps["key"]] = proj

        p1, p2, p3, p4, p5 = projects["p1"], projects["p2"], projects["p3"], projects["p4"], projects["p5"]

        # Collaborations
        collab_specs = [
            (p1, u2, "UI/UX Design", "PENDING"),
            (p1, u3, "Backend Development", "PENDING"),
            (p1, u5, "Fullstack & DevOps", "ACCEPTED"),
            (p2, u4, "Data Science", "PENDING"),
            (p3, u1, "Frontend Web Developer", "ACCEPTED"),
            (p3, u4, "Data Analyst", "ACCEPTED"),
            (p4, u1, "Web Developer", "PENDING"),
            (p5, u3, "Backend Development", "ACCEPTED"),
        ]
        for proj, usr, role, st in collab_specs:
            Collaboration.objects.get_or_create(
                project_id=proj.project_id,
                id_pengguna=usr.id_pengguna,
                defaults={"role": role, "status": st},
            )

        # Calendar / Tasks
        if not CalendarEvent.objects.filter(title="Setup REST API & Schema PostgreSQL").exists():
            CalendarEvent.objects.create(
                project_id=p1.project_id,
                id_pengguna=u1.id_pengguna,
                assigned_to=u5.id_pengguna,
                title="Setup REST API & Schema PostgreSQL",
                description="Menyiapkan model Django dan migrasi awal untuk deployment Vercel.",
                sprint="Sprint 1",
                deadline=now + timedelta(days=5),
                progress=75,
                notes="Endpoint auth dan project sudah siap diuji.",
                is_done=False,
            )
        if not CalendarEvent.objects.filter(title="Wireframe Dashboard Marketplace").exists():
            CalendarEvent.objects.create(
                project_id=p3.project_id,
                id_pengguna=u2.id_pengguna,
                assigned_to=u1.id_pengguna,
                title="Wireframe Dashboard Marketplace",
                description="Finalisasi design system dan komponen kartu proyek.",
                sprint="Sprint 1",
                deadline=now - timedelta(days=4),
                progress=100,
                notes="Sudah disetujui seluruh tim.",
                is_done=True,
            )

        # Activity Logs (spread across last 30 days for rich heatmap)
        if ActivityLog.objects.count() == 0:
            ActivityLog.objects.create(user=u1, project=p1, action="CREATED_PROJECT", message=f"Created project: {p1.title}", timestamp=now - timedelta(days=12))
            ActivityLog.objects.create(user=u1, project=p2, action="CREATED_PROJECT", message=f"Created project: {p2.title}", timestamp=now - timedelta(days=9))
            ActivityLog.objects.create(user=u1, project=p3, action="COLLAB_REQUEST", message="Requested collaboration: Frontend Web Developer", timestamp=now - timedelta(days=8))
            ActivityLog.objects.create(user=u1, project=p1, action="COLLAB_ACCEPTED", message=f"ACCEPT collaboration on project: {p1.title}", timestamp=now - timedelta(days=6))
            ActivityLog.objects.create(user=u1, project=p1, action="UPDATED_PROJECT", message=f"Updated project: {p1.title}", timestamp=now - timedelta(days=3))
            ActivityLog.objects.create(user=u5, project=p1, action="TASK_UPDATED", message="Updated task 'Setup REST API & Schema PostgreSQL' (75%)", timestamp=now - timedelta(days=1))
            ActivityLog.objects.create(user=u2, project=p3, action="PROJECT_COMPLETED", message=f"Completed project: {p3.title}", timestamp=now - timedelta(days=2))

        # Notifications
        if Notification.objects.count() == 0:
            Notification.objects.create(
                recipient_user_id=u1.id_pengguna,
                actor_user_id=u2.id_pengguna,
                project_id=p1.project_id,
                type="COLLABORATION_REQUEST",
                title="Permintaan Kolaborasi Baru",
                message=f"Rina Aulia ingin bergabung ke proyek '{p1.title}' sebagai UI/UX Design.",
            )
            Notification.objects.create(
                recipient_user_id=u1.id_pengguna,
                actor_user_id=u3.id_pengguna,
                project_id=p1.project_id,
                type="COLLABORATION_REQUEST",
                title="Permintaan Kolaborasi Baru",
                message=f"Bagas Saputra ingin bergabung ke proyek '{p1.title}' sebagai Backend Development.",
            )

        # Ratings
        ProjectRating.objects.get_or_create(
            project_id=p3.project_id,
            rated_user_id=u1.id_pengguna,
            defaults={
                "owner_user_id": u2.id_pengguna,
                "rating_value": 5,
                "review": "Dimas cepat tanggap dan hasil implementasi web-nya rapi.",
            },
        )

        # Portfolios
        if not Portfolio.objects.filter(id_pengguna=u1.id_pengguna).exists():
            Portfolio.objects.create(
                id_pengguna=u1.id_pengguna,
                title="Hijau Kita",
                description="Platform aksi lingkungan untuk mendukung program SDGs: info kegiatan, donasi, dan komunitas.",
                file_url="https://github.com/collabin-demo/hijau-kita",
                image="https://picsum.photos/seed/porto2/800/500",
            )
            Portfolio.objects.create(
                id_pengguna=u1.id_pengguna,
                title="Moneyger",
                description="Aplikasi pengelola keuangan pribadi dengan pencatatan otomatis dan laporan bulanan.",
                file_url="https://github.com/collabin-demo/moneyger",
                image="https://picsum.photos/seed/porto3/800/500",
            )

        # Recommendation
        if not Recommendation.objects.exists():
            Recommendation.objects.create(
                rec_user=u2.id_pengguna,
                to_user=u1.id_pengguna,
                project_id=p4.project_id,
                message="Dimas cocok membantu frontend Next.js di proyek API Marketplace UMKM.",
                status="PENDING",
            )

        # Chat messages
        if not ProjectMessage.objects.exists():
            ProjectMessage.objects.create(
                project_id=p1.project_id,
                sender_id=u1.id_pengguna,
                text="Halo tim! Selamat bergabung di proyek Bank Sampah Digital!",
            )
            ProjectMessage.objects.create(
                project_id=p1.project_id,
                sender_id=u5.id_pengguna,
                text="Siap, aku sudah mulai setup backend Django dan PostgreSQL.",
            )

        self.stdout.write(self.style.SUCCESS("Seed Collab-in selesai. Akun demo: dimas@collabin.dev / password123"))
