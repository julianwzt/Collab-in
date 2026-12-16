import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = {
  title: "Syarat & Ketentuan — Collab-in",
  description: "Syarat dan ketentuan penggunaan platform kolaborasi proyek Collab-in.",
};

export default function TermsOfServicePage() {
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
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                Syarat &amp; Ketentuan (Terms of Service)
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">Terakhir diperbarui: 17 Desember 2026</p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">1. Penggunaan Platform</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Collab-in adalah platform kolaborasi proyek untuk mahasiswa, pengembang, desainer, dan peneliti. Dengan
              mendaftar atau masuk, Anda setuju untuk menjaga etika profesional, tidak mengunggah konten ilegal atau
              melanggar hak cipta, dan bertanggung jawab atas aktivitas akun Anda.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">2. Hak Kekayaan Intelektual &amp; Konten Proyek</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Seluruh deskripsi proyek, kode repositori, dan karya portofolio yang Anda publikasikan tetap menjadi hak
              milik pembuat atau kontributor proyek masing-masing sesuai kesepakatan tim.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-gray-900">3. Keamanan Akun &amp; Layanan</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Pengguna dilarang menyalahgunakan fitur chat, lamaran kolaborasi, atau sistem verifikasi OTP. Kami berhak
              menangguhkan akun yang terbukti melakukan spam atau penyalahgunaan. Untuk bantuan, hubungi{" "}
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
