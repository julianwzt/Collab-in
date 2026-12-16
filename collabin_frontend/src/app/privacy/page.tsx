import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Kebijakan Privasi — Collab-in",
  description:
    "Kebijakan privasi resmi Collab-in mengenai pengumpulan, penggunaan, penyimpanan, dan perlindungan data pengguna.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#1A1A1A] flex flex-col">
      <header className="bg-white border-b border-gray-200/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-8 h-8 rounded-xl object-contain" />
            <span className="text-lg font-extrabold text-gray-900">
              Collab<span className="text-[#F7941D]">-in</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#F7941D]"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF1E0] text-[#D97706] flex items-center justify-center border border-orange-200">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                Kebijakan Privasi (Privacy Policy)
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">Terakhir diperbarui: 17 Desember 2026</p>
            </div>
          </div>

          <p className="text-sm text-gray-700 leading-relaxed">
            <strong>Collab-in</strong> menghormati dan melindungi privasi setiap pengguna platform kolaborasi proyek
            open-source dan talenta digital kami di{" "}
            <a href="https://collab-in-vm2o.vercel.app" className="text-[#D97706] underline">
              https://collab-in-vm2o.vercel.app
            </a>
            . Dokumen ini menjelaskan data apa saja yang kami kumpulkan, bagaimana kami menggunakannya, serta hak Anda
            atas data pribadi Anda.
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">1. Data yang Kami Kumpulkan</h2>
            <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1.5 leading-relaxed">
              <li>
                <strong>Informasi Akun &amp; Autentikasi:</strong> Nama lengkap, username, alamat email/Gmail, nomor
                telepon (jika mendaftar via SMS OTP), serta foto profil. Jika Anda memilih masuk menggunakan{" "}
                <strong>Google Sign-In</strong>, kami hanya mengakses data profil dasar Anda (nama, alamat email, dan
                foto avatar) untuk autentikasi akun.
              </li>
              <li>
                <strong>Profil Talenta &amp; Portofolio:</strong> Institusi, keahlian (skill tags), bio, tautan
                GitHub/LinkedIn, serta karya portofolio atau gambar sampul proyek yang Anda unggah.
              </li>
              <li>
                <strong>Aktivitas Kolaborasi:</strong> Proyek yang Anda buat atau ikuti, lamaran kolaborasi, tugas
                sprint pada kalender, log aktivitas, pesan diskusi tim, serta rating/ulasan antar kolaborator.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">2. Tujuan Penggunaan Data</h2>
            <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1.5 leading-relaxed">
              <li>Memverifikasi identitas pengguna dan mengamankan akses akun (termasuk pengiriman OTP via Email/SMS).</li>
              <li>Menampilkan rekomendasi proyek yang relevan berdasarkan keahlian Anda di Marketplace.</li>
              <li>Mengelola kolaborasi tim, kalender sprint, notifikasi tenggat waktu, dan ruang obrolan proyek.</li>
              <li>Menampilkan rekam jejak kontribusi dan portofolio terverifikasi kepada sesama pengguna platform.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">3. Penyimpanan, Keamanan, &amp; Pihak Ketiga</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Data akun dan aktivitas kolaborasi disimpan secara terenkripsi menggunakan infrastruktur database
              PostgreSQL (Neon), sedangkan media gambar yang Anda unggah disimpan melalui layanan penyimpanan awan
              Cloudinary. Kami <strong>tidak pernah menjual, menyewakan, atau memperdagangkan</strong> data pribadi
              pengguna maupun data Google Sign-In Anda kepada pihak ketiga untuk keperluan iklan atau pemasaran.
            </p>
            <p className="text-sm text-gray-700 leading-relaxed">
              Penggunaan dan transfer informasi yang diterima Collab-in dari Google API mematuhi{" "}
              <em>Google API Services User Data Policy</em>, termasuk persyaratan <em>Limited Use</em>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">4. Hak Pengguna &amp; Penghapusan Data</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Anda dapat melihat, memperbarui informasi profil, mengganti kata sandi, atau menghapus akun Anda kapan
              saja melalui menu <strong>Profil</strong> di dalam aplikasi Collab-in. Untuk permintaan penghapusan data
              atau pertanyaan terkait privasi, silakan hubungi pengelola melalui email{" "}
              <a href="mailto:julianwimanjaya4639@gmail.com" className="text-[#D97706] underline">
                julianwimanjaya4639@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
