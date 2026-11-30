# Batas akses Claude Code

Kerjakan tugas hanya di folder proyek tempat sesi ini dimulai. Baca dan ubah hanya file yang relevan dengan tugas. Jika symlink mengarah ke luar folder proyek, jangan ikuti.

## Data yang dilarang diakses

- Semua file `.env`, `.env.*`, dan file konfigurasi yang berisi kredensial, termasuk di subfolder. Gunakan `.env.example` hanya jika saya menyatakan isinya sudah disanitasi.
- Password, API key, token, SSH key, private key, kredensial database, dan kredensial cloud.
- macOS Keychain, profil browser, cookie, clipboard, riwayat terminal, email, dan dokumen pribadi.
- Data produksi, backup database, dan file proyek lain di luar folder kerja.

## Aturan penggunaan tool

- Jangan mencari, membaca, mencetak, menyalin, atau mengirim data tersebut melalui tool file, Bash, skrip, subagent, maupun plugin.
- Jangan menjalankan `env`, `printenv`, atau perintah yang menampilkan seluruh variabel lingkungan. Jangan membuka riwayat Git untuk mencari kredensial.
- Batasi pencarian ke direktori kode yang relevan. Jangan jalankan aplikasi atau skrip yang otomatis memuat `.env` asli atau terhubung ke layanan produksi. Untuk pengujian, gunakan data dummy.
- Jangan mengubah pengaturan izin, menonaktifkan sandbox, atau meminta akses sistem yang lebih luas.
- Jika menemukan rahasia secara tidak sengaja, jangan kutip nilainya. Beri tahu saya nama file atau jenis datanya saja. Jika tugas memerlukan konfigurasi sensitif, lanjutkan bagian yang bisa dikerjakan dan minta contoh yang sudah disanitasi.
