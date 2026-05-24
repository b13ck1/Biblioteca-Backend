const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const { sql, poolPromise } = require('../config/db');
const { verificarToken } = require('../controllers/authMiddleware');
const nodemailer = require('nodemailer');


// ── Transporter de correo ─────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ── HTML de la boleta ─────────────────────────────────────────────────────────
const generarBoleta = (usuario, detalles, total, idVenta, fecha) => {
  const filas = detalles.map(item => `
    <tr>
      <td style="padding:12px 16px; border-bottom:1px solid #f3f4f6;">
        <div style="font-weight:600; color:#111827;">${item.titulo || 'Libro'}</div>
        <div style="font-size:12px; color:#9ca3af;">x${item.cantidad}</div>
      </td>
      <td style="padding:12px 16px; border-bottom:1px solid #f3f4f6; text-align:right; font-weight:700; color:#4f46e5;">
        S/ ${(Number(item.precio) * item.cantidad).toFixed(2)}
      </td>
    </tr>
  `).join('');

  return `
  <!DOCTYPE html>
  <html lang="es">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
  <body style="margin:0; padding:0; background:#f9fafb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
    
    <div style="max-width:560px; margin:40px auto; background:#fff; border-radius:24px; overflow:hidden; box-shadow:0 4px 24px rgba(0,0,0,0.06);">
      
      <!-- Header -->
      <div style="background:#4f46e5; padding:32px; text-align:center;">
        <div style="font-size:28px; margin-bottom:6px;">📚</div>
        <h1 style="margin:0; color:#fff; font-size:22px; font-weight:700; letter-spacing:-0.5px;">Biblioteca Central</h1>
        <p style="margin:6px 0 0; color:#c7d2fe; font-size:13px;">Comprobante de compra</p>
      </div>

      <!-- Éxito -->
      <div style="padding:28px 32px 0;">
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:16px; display:flex; align-items:center; gap:12px;">
          <div style="background:#22c55e; border-radius:50%; width:32px; height:32px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
            <span style="color:#fff; font-size:16px;">✓</span>
          </div>
          <div>
            <div style="font-weight:700; color:#166534; font-size:14px;">¡Pago exitoso!</div>
            <div style="color:#16a34a; font-size:12px;">Tu pedido ha sido confirmado y procesado.</div>
          </div>
        </div>
      </div>

      <!-- Info del pedido -->
      <div style="padding:24px 32px 0;">
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <span style="font-size:12px; color:#9ca3af; text-transform:uppercase; letter-spacing:0.5px;">N° de venta</span>
          <span style="font-size:12px; font-weight:700; color:#374151;">#${idVenta}</span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <span style="font-size:12px; color:#9ca3af; text-transform:uppercase; letter-spacing:0.5px;">Fecha</span>
          <span style="font-size:12px; font-weight:700; color:#374151;">${fecha}</span>
        </div>
        <div style="display:flex; justify-content:space-between;">
          <span style="font-size:12px; color:#9ca3af; text-transform:uppercase; letter-spacing:0.5px;">Cliente</span>
          <span style="font-size:12px; font-weight:700; color:#374151;">${usuario.nombre}</span>
        </div>
      </div>

      <!-- Divisor -->
      <div style="margin:24px 32px 0; border-top:1px solid #f3f4f6;"></div>

      <!-- Detalle de productos -->
      <div style="padding:20px 32px 0;">
        <p style="margin:0 0 12px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; color:#9ca3af;">Detalle del pedido</p>
        <table style="width:100%; border-collapse:collapse; border-radius:12px; overflow:hidden; border:1px solid #f3f4f6;">
          ${filas}
        </table>
      </div>

      <!-- Total -->
      <div style="margin:20px 32px 0; background:#f9fafb; border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-weight:700; color:#374151; font-size:15px;">Total pagado</span>
        <span style="font-weight:800; color:#4f46e5; font-size:22px;">S/ ${Number(total).toFixed(2)}</span>
      </div>

      <!-- Footer -->
      <div style="padding:28px 32px; text-align:center;">
        <p style="margin:0 0 4px; font-size:13px; color:#6b7280;">Gracias por tu compra, <strong>${usuario.nombre}</strong> 🎉</p>
        <p style="margin:0; font-size:12px; color:#9ca3af;">Si tienes alguna consulta, responde este correo.</p>
      </div>

      <!-- Stripe badge -->
      <div style="background:#f9fafb; padding:16px; text-align:center; border-top:1px solid #f3f4f6;">
        <p style="margin:0; font-size:11px; color:#d1d5db;">🔒 Pago procesado de forma segura por <strong>Stripe</strong></p>
      </div>

    </div>
  </body>
  </html>
  `;
};

//  Crear Payment Intent ──────────────────────────────────────────────
router.post('/pago/crear-intent', verificarToken, async (req, res) => {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { total } = req.body;
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100),
      currency: 'pen',
      receipt_email: req.user.correo,
      metadata: { idUsuario: req.user.idUsuario.toString() },
    });
    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (err) {
    console.error('Error creando PaymentIntent:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Confirmar pago y registrar venta ──────────────────────────────────
router.post('/pago/confirmar', verificarToken, async (req, res) => {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { paymentIntentId, detalles, total } = req.body;
  const idUsuario = req.user.idUsuario;

  try {
    // Verificar con Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({ error: 'El pago no fue confirmado por Stripe.' });
    }

    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    let idVenta;
    try {
      // Obtener datos del usuario para la boleta
      const usuarioResult = await pool.request()
        .input('idUsuario', sql.Int, idUsuario)
        .query('SELECT nombre, correo FROM Usuario WHERE idUsuario = @idUsuario');
      const usuario = usuarioResult.recordset[0];

      // Insertar en Venta
      const ventaResult = await transaction.request()
        .input('idUsuario', sql.Int, idUsuario)
        .input('total', sql.Decimal(10, 2), total)
        .query(`INSERT INTO Venta (idUsuario, fecha, total, estado)
                OUTPUT INSERTED.idVenta
                VALUES (@idUsuario, GETDATE(), @total, 'Completado')`);

      idVenta = ventaResult.recordset[0].idVenta;

      // Insertar cada libro en DetalleVenta
      for (const item of detalles) {
        await transaction.request()
          .input('idVenta', sql.Int, idVenta)
          .input('idLibro', sql.Int, item.idLibro)
          .input('cantidad', sql.Int, item.cantidad)
          .input('precioUnitario', sql.Decimal(10, 2), item.precio)
          .query(`INSERT INTO DetalleVenta (idVenta, idLibro, cantidad, precioUnitario)
                  VALUES (@idVenta, @idLibro, @cantidad, @precioUnitario)`);

        // Reducir stock
        await transaction.request()
          .input('idLibro', sql.Int, item.idLibro)
          .input('cantidad', sql.Int, item.cantidad)
          .query('UPDATE Libro SET stock = stock - @cantidad WHERE idLibro = @idLibro');
      }

      // Vaciar carrito
      await transaction.request()
        .input('idUsuario', sql.Int, idUsuario)
        .query('DELETE FROM CarritoItem WHERE idUsuario = @idUsuario');

      await transaction.commit();

      // Enviar boleta por correo
      const fecha = new Date().toLocaleDateString('es-PE', {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });

      await transporter.sendMail({
        from: `"Biblioteca Central" <${process.env.EMAIL_USER}>`,
        to: usuario.correo,
        subject: `✅ Boleta de compra #${idVenta} — Biblioteca Central`,
        html: generarBoleta(usuario, detalles, total, idVenta, fecha),
      });

      console.log(`📧 Boleta enviada a ${usuario.correo}`);
      res.json({ success: true, idVenta });

    } catch (dbErr) {
      await transaction.rollback();
      throw dbErr;
    }

  } catch (err) {
    console.error('Error confirmando pago:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;