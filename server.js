
require("dotenv").config();

const express = require("express");
const nodemailer = require("nodemailer");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

// ===============================
// PENGATURAN SERVER
// ===============================

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(cors({
  origin: [
    process.env.FRONTEND_ORIGIN || "http://localhost:5500",
    "http://127.0.0.1:5500"
  ]
}));

app.use(express.json({ limit: "20kb" }));

app.use("/api/", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: {
    success: false,
    message: "Terlalu banyak permintaan. Coba lagi nanti."
  }
}));

// ===============================
// KONFIGURASI EMAIL GMAIL
// ===============================

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD
  }
});

const clean = (value, max = 300) =>
  String(value || "").trim().slice(0, max);

const validEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// ===============================
// 1. FORM CONTACT
// ===============================

app.post("/api/contact", async (req, res) => {
  try {
    const {
      name,
      email,
      whatsapp,
      service,
      message
    } = req.body;

    if (!name || !email || !whatsapp || !service || !message) {
      return res.status(400).json({
        success: false,
        message: "Mohon lengkapi semua formulir Contact."
      });
    }

    if (!validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Format email tidak valid."
      });
    }

    const details = `
PESAN KONSULTASI BARU
PINKOVA AGENCY

Nama: ${clean(name)}
Email: ${clean(email)}
WhatsApp: ${clean(whatsapp)}
Layanan: ${clean(service)}

Pesan pelanggan:
${clean(message, 2000)}
    `;

    // Kirim pesan ke email admin
    await transporter.sendMail({
      from: `"Pinkova Agency" <${process.env.GMAIL_USER}>`,
      to: process.env.OWNER_EMAIL,
      replyTo: clean(email),
      subject: `Konsultasi Baru dari ${clean(name)}`,
      text: details
    });

    // Kirim konfirmasi ke pelanggan
    await transporter.sendMail({
      from: `"Pinkova Agency" <${process.env.GMAIL_USER}>`,
      to: clean(email),
      subject: "Pesan Kamu Diterima - Pinkova Agency",
      text: `
Halo ${clean(name)}!

Terima kasih telah menghubungi Pinkova Agency.

Pesan konsultasi kamu sudah kami terima.
Tim kami akan segera menghubungi kamu.

${details}

Salam,
Pinkova Agency
      `
    });

    return res.json({
      success: true,
      message: "Pesan berhasil dikirim. Silakan cek email kamu."
    });

  } catch (error) {
    console.error("CONTACT ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Pesan gagal dikirim. Periksa konfigurasi Gmail."
    });
  }
});

// ===============================
// 2. FORM CHECKOUT
// ===============================

app.post("/api/orders", async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      businessName,
      service,
      packageName,
      price,
      payment
    } = req.body;

    if (
      !name || !email || !phone ||
      !service || !packageName || !payment
    ) {
      return res.status(400).json({
        success: false,
        message: "Mohon lengkapi semua data pesanan."
      });
    }

    if (!validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Format email pelanggan tidak valid."
      });
    }

    const orderCode =
      "PKV-" + Date.now().toString().slice(-9);

    const details = `
PESANAN BARU PINKOVA AGENCY

Kode Pesanan: ${orderCode}
Nama: ${clean(name)}
Email: ${clean(email)}
WhatsApp: ${clean(phone)}
Nama Bisnis: ${clean(businessName)}
Layanan: ${clean(service)}
Paket: ${clean(packageName)}
Harga: ${clean(price)}
Metode Pembayaran: ${clean(payment)}

Catatan:
Pilihan pembayaran ini belum memproses transaksi sungguhan.
    `;

    // Kirim pesanan ke admin
    await transporter.sendMail({
      from: `"Pinkova Agency" <${process.env.GMAIL_USER}>`,
      to: process.env.OWNER_EMAIL,
      replyTo: clean(email),
      subject: `Pesanan Baru ${orderCode}`,
      text: details
    });

    // Kirim konfirmasi ke pelanggan
    await transporter.sendMail({
      from: `"Pinkova Agency" <${process.env.GMAIL_USER}>`,
      to: clean(email),
      subject: "Konfirmasi Pesanan Pinkova Agency",
      text: `
Halo ${clean(name)}!

Terima kasih telah memesan layanan Pinkova Agency.

Pesanan kamu sudah kami terima.

${details}

Tim Pinkova Agency akan menghubungi kamu untuk proses selanjutnya.

Salam,
Pinkova Agency
      `
    });

    return res.json({
      success: true,
      orderCode,
      message: "Pesanan berhasil dikirim melalui email."
    });

  } catch (error) {
    console.error("ORDER ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Pesanan gagal dikirim. Periksa konfigurasi Gmail."
    });
  }
});

// ===============================
// 3. CEK SERVER
// ===============================

app.get("/api/health", (req, res) => {
  res.json({
    status: "Pinkova server aktif."
  });
});

// ===============================
// 4. JALANKAN SERVER
// ===============================

app.listen(PORT, () => {
  console.log(
    `Pinkova Agency berjalan di http://localhost:${PORT}`
  );

  transporter.verify()
    .then(() => {
      console.log("Koneksi Gmail berhasil.");
    })
    .catch((error) => {
      console.error("Koneksi Gmail gagal:", error.message);
    });
});
