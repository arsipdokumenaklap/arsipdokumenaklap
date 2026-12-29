import { useState, useContext, useRef } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiChevronDown,
  FiEdit3,
  FiFileText,
  FiGrid,
  FiMonitor,
  FiUploadCloud,
} from "react-icons/fi";
import { DocumentContext } from "../context/DocumentContext";
import { KonfirmasiContext } from "../context/KonfirmasiContext";
import { UploadContext } from "../context/UploadContext";
import { TahunContext } from "../context/TahunContext";

const JENIS_SURAT = [
  "Surat Masuk",
  "Surat Keluar",
  "Nota Dinas",
  "Surat Keputusan",
  "SPJ Perdin",
  "SPJ Makan-Minum",
  "SPJ Honorarium",
  "SPJ Cetak",
  "Surat Pengantar",
  "Surat Cuti",
  "Dokumen Lainnya"
];

const JENIS_FILE = [
  { label: "PDF", accept: ".pdf", icon: FiFileText, warna: "text-red-500" },
  { label: "Word", accept: ".doc,.docx", icon: FiFileText, warna: "text-blue-500" },
  { label: "Excel", accept: ".xls,.xlsx", icon: FiGrid, warna: "text-green-600" },
  { label: "PowerPoint", accept: ".ppt,.pptx", icon: FiMonitor, warna: "text-orange-500" },
];

const SEMUA_FORMAT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx";
const MAKS_UKURAN_FILE = 20 * 1024 * 1024; // 20 MB

const INFO_UPLOAD = [
  "isi nama Dokumen",
  "Pilih Jenis Surat",
  "Pilih Format",
  "Upload Dokumen Maksimal 20 MB",
];

// "Nota_Dinas_01.pdf" -> "Nota Dinas 01" (buang ekstensi, garis bawah jadi spasi)
function namaDariFile(namaFile) {
  return namaFile
    .replace(/\.[^.]+$/, "")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ikonUntukJenisFile(tipeFile) {
  return JENIS_FILE.find((j) => j.label === tipeFile) || JENIS_FILE[0];
}

function SelectField({ icon: Icon, iconClass = "text-blue-400", children, ...props }) {
  return (
    <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-lg px-3 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white transition">
      <Icon className={`${iconClass} shrink-0`} />
      <select
        {...props}
        className="w-full bg-transparent p-3 outline-none appearance-none cursor-pointer"
      >
        {children}
      </select>
      <FiChevronDown className="text-gray-400 text-sm shrink-0 pointer-events-none" />
    </div>
  );
}

// ubin SVG berisi tulisan "TA <tahun>" miring; diulang memenuhi kotak sebagai watermark
function watermarkTahun(tahun, rgb, opasitas) {
  const teks = (x, y) =>
    `<text x='${x}' y='${y}' transform='rotate(-25 ${x} ${y})' text-anchor='middle' ` +
    `font-family='Arial,Helvetica,sans-serif' font-size='19' font-weight='700' ` +
    `fill='rgba(${rgb},${opasitas})'>TA ${tahun}</text>`;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='190' height='120'>` +
    teks(50, 38) + teks(145, 98) +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// nama dibandingkan tanpa peduli huruf besar/kecil dan spasi berlebih
const normalisasiNama = (t) => String(t || "").trim().replace(/\s+/g, " ").toLowerCase();

function UploadPage() {
  const { documents, sampah } = useContext(DocumentContext);
  const { mulaiUpload } = useContext(UploadContext);
  const konfirmasi = useContext(KonfirmasiContext);
  // tahun anggaran aktif, ditampilkan sebagai watermark di kotak upload
  const { tahun } = useContext(TahunContext);
  const inputFileRef = useRef(null);
  // true kalau nama surat sudah diketik/diedit sendiri, jadi tidak ditimpa nama file
  const namaManualRef = useRef(false);

  const [namaSurat, setNamaSurat] = useState("");
  const [jenisSurat, setJenisSurat] = useState("");
  const [jenisFile, setJenisFile] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sedangDrag, setSedangDrag] = useState(false);

  // nama surat yang sama dengan dokumen yang sudah ada di tahun anggaran ini
  const kunciNama = normalisasiNama(namaSurat);
  const namaKembar = kunciNama
    ? documents.find((d) => normalisasiNama(d.nama) === kunciNama)
    : null;
  const kembarDiSampah =
    kunciNama && !namaKembar
      ? sampah.find((d) => normalisasiNama(d.nama) === kunciNama)
      : null;

  const jenisFileTerpilih = JENIS_FILE.find((j) => j.label === jenisFile);
  const IkonJenisFile = jenisFileTerpilih?.icon || FiFileText;
  const warnaIkonJenisFile = jenisFileTerpilih?.warna || "text-blue-400";

  const cekFile = (file) => {
    if (file.size > MAKS_UKURAN_FILE) {
      return "Ukuran file maksimal 20 MB";
    }

    if (jenisFileTerpilih) {
      const diizinkan = jenisFileTerpilih.accept
        .split(",")
        .map((ext) => ext.trim().toLowerCase());

      if (!diizinkan.some((ext) => file.name.toLowerCase().endsWith(ext))) {
        return `File yang dipilih bukan format ${jenisFileTerpilih.label}. Silakan pilih file ${jenisFileTerpilih.accept}`;
      }
    }

    return null;
  };

  const kosongkanInputFile = () => {
    if (inputFileRef.current) inputFileRef.current.value = "";
  };

  const prosesFile = (file) => {
    if (!file) return;

    const pesanError = cekFile(file);
    if (pesanError) {
      konfirmasi.info("File tidak bisa dipakai", pesanError, "peringatan");
      kosongkanInputFile();
      return;
    }

    setSelectedFile(file);

    // isi otomatis nama surat dari nama file, selama belum diedit manual
    if (!namaManualRef.current) setNamaSurat(namaDariFile(file.name));
  };

  const handleFileChange = (e) => prosesFile(e.target.files[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setSedangDrag(false);
    prosesFile(e.dataTransfer.files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setSedangDrag(true);
  };

  const handleUpload = async () => {
    if (!namaSurat.trim())
      return konfirmasi.info("Nama surat belum diisi", "Masukkan nama surat terlebih dahulu.", "peringatan");
    if (!jenisSurat)
      return konfirmasi.info("Jenis surat belum dipilih", "Pilih jenis surat terlebih dahulu.", "peringatan");
    if (!jenisFile)
      return konfirmasi.info("Jenis file belum dipilih", "Pilih jenis file terlebih dahulu.", "peringatan");
    if (!selectedFile)
      return konfirmasi.info("File belum dipilih", "Pilih file terlebih dahulu.", "peringatan");

    const pesanError = cekFile(selectedFile);
    if (pesanError) return konfirmasi.info("File tidak bisa dipakai", pesanError, "peringatan");

    // peringatan kalau nama surat sudah dipakai dokumen lain di tahun ini
    if (namaKembar) {
      const ya = await konfirmasi({
        tipe: "peringatan",
        judul: "Nama surat sudah ada",
        pesan: `Di arsip TA ${tahun} sudah ada dokumen dengan nama yang sama (${namaKembar.kategori || "-"}, ${namaKembar.tanggal || "-"}). Tetap upload sebagai dokumen baru?`,
        detail: namaSurat.trim(),
        catatan: "Sebaiknya ganti nama agar dokumen mudah dibedakan.",
        tombolYa: "Ya, Tetap Upload",
      });
      if (!ya) return;
    }

    // upload berjalan di latar belakang (lihat panel di pojok kanan bawah)
    mulaiUpload({
      file: selectedFile,
      nama: namaSurat.trim(),
      kategori: jenisSurat,
      tipeFile: jenisFile,
    });

    setNamaSurat("");
    namaManualRef.current = false;
    setJenisSurat("");
    setJenisFile("");
    setSelectedFile(null);
    kosongkanInputFile();
  };

  return (
     <div>

      <div className="mb-8">
        <h1 className="anim-slide-kiri text-2xl font-extrabold tracking-tight text-blue-950">
          Sistem Arsip Digital
        </h1>

        <p
          className="anim-slide-kiri text-gray-500 mt-2 text-lg"
          style={{ animationDelay: "120ms" }}
        >
          Upload dan kelola dokumen arsip digital
        </p>

        <div
          className="anim-garis h-1 w-20 rounded-full bg-blue-600 mt-4"
          style={{ animationDelay: "300ms" }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        <div
          className="anim-naik lg:col-span-2 bg-white rounded-2xl shadow p-6 md:p-8"
          style={{ animationDelay: "150ms" }}
        >

          <div className="space-y-4 mb-6">

            <div>
              <label className="block text-sm mb-2 font-medium">
                Nama Surat
              </label>

              <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-lg px-3 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white transition">
                <FiEdit3 className="text-blue-400 shrink-0" />
                <input
                  type="text"
                  placeholder="isi nama surat nya ya kakaks..."
                  value={namaSurat}
                  onChange={(e) => {
                    // kalau dikosongkan, isi otomatis aktif lagi untuk file berikutnya
                    namaManualRef.current = e.target.value.trim() !== "";
                    setNamaSurat(e.target.value);
                  }}
                  className="w-full bg-transparent p-3 outline-none"
                />
              </div>

              {(namaKembar || kembarDiSampah) && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  <FiAlertTriangle className="mt-0.5 shrink-0" />
                  <p>
                    {namaKembar ? (
                      <>
                        <b>Nama surat sudah ada</b> di arsip TA {tahun} ({namaKembar.kategori || "-"}, {namaKembar.tanggal || "-"}).
                        Ganti nama agar tidak double.
                      </>
                    ) : (
                      <>
                        <b>Nama ini ada di Sampah</b> (TA {tahun}). Kalau dokumen itu yang dicari,
                        pulihkan dari menu Sampah, atau ganti nama bila ini dokumen baru.
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>
                <label className="block text-sm mb-2 font-medium">
                  Jenis Surat
                </label>

                <SelectField
                  icon={FiFileText}
                  value={jenisSurat}
                  onChange={(e) => setJenisSurat(e.target.value)}
                >
                  <option value="" disabled>
                    Pilih jenis surat
                  </option>
                  {JENIS_SURAT.map((jenis) => (
                    <option key={jenis} value={jenis}>
                      {jenis}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div>
                <label className="block text-sm mb-2 font-medium">
                  Jenis File
                </label>

                <SelectField
                  icon={IkonJenisFile}
                  iconClass={warnaIkonJenisFile}
                  value={jenisFile}
                  onChange={(e) => {
                    const baru = JENIS_FILE.find((j) => j.label === e.target.value);
                    setJenisFile(e.target.value);

                    // file yang sudah dipilih tetap dipakai kalau formatnya cocok dengan jenis baru
                    if (selectedFile && baru) {
                      const cocok = baru.accept
                        .split(",")
                        .some((ext) => selectedFile.name.toLowerCase().endsWith(ext.trim().toLowerCase()));
                      if (!cocok) {
                        konfirmasi.info(
                          "File dilepas",
                          `File "${selectedFile.name}" bukan format ${baru.label}, jadi pilihannya dikosongkan. Pilih file ${baru.accept} atau ganti jenis file.`,
                          "peringatan"
                        );
                        setSelectedFile(null);
                        kosongkanInputFile();
                      }
                    }
                  }}
                >
                  <option value="" disabled>
                    Pilih jenis file
                  </option>
                  {JENIS_FILE.map((jenis) => (
                    <option key={jenis.label} value={jenis.label}>
                      {jenis.label}
                    </option>
                  ))}
                </SelectField>
              </div>

            </div>

          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={() => setSedangDrag(false)}
            onDrop={handleDrop}
            className={`relative isolate overflow-hidden border-2 border-dashed rounded-2xl px-6 py-12 text-center transition-all duration-200 ${
              sedangDrag
                ? "border-blue-600 bg-blue-50 scale-[1.01]"
                : "border-blue-300 bg-white"
            }`}
          >

            {/* watermark tahun anggaran: tulisan kecil berulang miring seperti watermark foto stok.
                Ada di belakang isi kotak dan tidak bisa diklik */}
            <style>{`
              .wm-tahun { background-image: var(--wm-terang); background-size: 190px 120px; }
              .dark .wm-tahun { background-image: var(--wm-gelap); }
            `}</style>
            <div
              aria-hidden="true"
              className="wm-tahun absolute inset-0 -z-10 pointer-events-none select-none"
              style={{ "--wm-terang": watermarkTahun(tahun, "37,99,235", 0.2), "--wm-gelap": watermarkTahun(tahun, "165,180,252", 0.22) }}
            />

            <FiUploadCloud
              size={64}
              className={`mx-auto text-blue-500 transition-transform duration-200 ${
                sedangDrag ? "-translate-y-1 scale-110" : ""
              }`}
            />

            <h2 className="text-2xl md:text-3xl font-bold mt-4 text-blue-950">
              Upload Dokumen{jenisFile ? ` ${jenisFile}` : ""}
            </h2>

            <p className="text-gray-500 mt-2">
              Drag & Drop file di sini
            </p>

            <p className="text-gray-400 text-sm my-2">
              atau
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-4">

              <label className="bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 active:scale-95 cursor-pointer transition font-medium">
                Pilih File{jenisFile ? ` ${jenisFile}` : ""}

                <input
                  ref={inputFileRef}
                  type="file"
                  accept={jenisFileTerpilih ? jenisFileTerpilih.accept : SEMUA_FORMAT}
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>

              <button
                onClick={handleUpload}
                className="px-6 py-3 rounded-xl text-white font-medium transition active:scale-95 bg-green-600 hover:bg-green-700"
              >
                Upload Dokumen
              </button>

            </div>

            {selectedFile && (
              <div className="anim-naik mt-5 inline-flex items-center gap-2 bg-green-50 text-green-700 font-medium px-4 py-2 rounded-lg text-sm max-w-full">
                <FiCheckCircle className="shrink-0" />
                <span className="truncate">
                  File dipilih: {selectedFile.name}
                  {jenisSurat && ` — ${jenisSurat}`}
                </span>
              </div>
            )}

            <p className="text-sm text-gray-400 mt-5">
              Maksimal ukuran file 20 MB
            </p>

          </div>

        </div>

        {/* Kolom kanan: Informasi Upload + Upload Terbaru */}
        <div className="space-y-5">

          <div
            className="anim-naik bg-white rounded-2xl shadow p-6 h-fit"
            style={{ animationDelay: "250ms" }}
          >
            <h2 className="font-bold text-xl mb-4 text-blue-950">
              Informasi Upload
            </h2>

            <ul className="space-y-3 text-gray-600">
              {INFO_UPLOAD.map((teks) => (
                <li key={teks} className="flex items-start gap-3">
                  <FiCheckCircle className="text-green-500 mt-1 shrink-0" />
                  <span>{teks}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="anim-naik bg-white rounded-2xl shadow p-6"
            style={{ animationDelay: "350ms" }}
          >
            <h2 className="text-xl font-bold mb-4 text-blue-950">
              Upload Terbaru
            </h2>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">

              {documents.length === 0 && (
                <p className="text-gray-400 text-center py-6">
                  Belum ada dokumen yang diupload
                </p>
              )}

              {documents.slice(0, 5).map((doc) => {
                const jenis = ikonUntukJenisFile(doc.tipeFile);
                const Ikon = jenis.icon;

                return (
                  <div
                    key={doc.id}
                    className="flex justify-between items-center gap-3 border-b last:border-b-0 pb-3 last:pb-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Ikon className={`${jenis.warna} shrink-0`} size={25} />

                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {doc.nama}
                        </p>

                        <p className="text-sm text-gray-500 truncate">
                          {doc.kategori}
                          {doc.tipeFile && ` • ${doc.tipeFile}`} • {doc.tanggal}
                        </p>
                      </div>
                    </div>

                    <span className="bg-green-100 text-green-700 px-3 py-1 rounded-lg text-sm shrink-0">
                      Berhasil
                    </span>
                  </div>
                );
              })}

            </div>
          </div>

        </div>

      </div>   {/* penutup grid */}

    </div>
  );
}

export default UploadPage;