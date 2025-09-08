const express = require('express')
const client = require('../connection/connection')
const router = express.Router()
const midtransClient = require('midtrans-client')
const twilio = require('twilio')

const snap = new midtransClient.Snap({ 
    isProduction: false, 
    serverKey: process.env.SERVER_KEY 
});

const messageWA = twilio(process.env.ACCOUNT_SID, process.env.AUTH_TOKEN)

router.post('/midtrans/notification', async (req, res) => {
    try {
        const notification = await snap.transaction.notification(req.body);

        const orderId = notification.order_id; 
        const transactionStatus = notification.transaction_status;

        let status = 'pending';
        if(transactionStatus === 'capture' || transactionStatus === 'settlement'){
            status = 'success';
        } else if(transactionStatus === 'cancel' || transactionStatus === 'deny' || transactionStatus === 'expire'){
            status = 'failed';
        }

        const updatePayment = 'UPDATE payment SET status = $1 WHERE order_id = $2 RETURNING booking_id';
        client.query(updatePayment, [status, orderId], (err, result) => {
            if(err){
                console.error(err);
                return res.status(500).send('gagal update payment status');
            }

            const bookingId = result.rows[0].booking_id;

            if(status === 'failed'){
                const updateBooking = `
                    UPDATE booking SET status_payment = $1 WHERE id = $2 RETURNING jadwal_id
                `;
                client.query(updateBooking, ['cancelled', bookingId], (err, resultBooking) => {
                    if(err){
                        console.error(err);
                        return res.status(500).send('gagal update booking');
                    }
                    const jadwalId = resultBooking.rows[0].jadwal_id;

                    const freeSlot = 'UPDATE jadwal_booking SET is_taken = false WHERE id = $1';
                    client.query(freeSlot, [jadwalId], (err) => {
                        if(err){
                            console.error(err);
                            return res.status(500).send('gagal buka slot jadwal');
                        }
                        res.status(200).send('booking gagal, slot dibuka lagi');
                    });
                });
            } else {
                const updateBooking = 'UPDATE booking SET status_payment = $1 WHERE id = $2 AND status_payment != $1 RETURNING id';
                client.query(updateBooking, [status, bookingId], (err, bookingUpResult) => {
                    if(err){
                        console.error(err);
                        return res.status(500).send('gagal update booking status');
                    }

                    if(bookingUpResult.rows.length === 0){
                        console.log('Booking sudah diproses sebelumnya, skip kirim WA');
                        return res.status(200).send('sudah diproses');
                    }


                    const getData =
                    `
                        SELECT booking.nama_booking, booking.no_hp, jadwal_booking.tanggal_booking, jadwal_booking.jam_mulai, jadwal_booking.jam_selesai
                        FROM booking
                        JOIN jadwal_booking ON booking.jadwal_id = jadwal_booking.id
                        WHERE booking.id = $1
                    `
                    client.query(getData, [bookingId], (err, bookingResult) => {
                        if(err){
                            return res.status(500).send('Error')
                        }

                        const bookingData = bookingResult.rows[0]
                        const adminPhone = process.env.ADMIN_NUMBER
                        const message = 
                        `Booking baru masuk! Nama: ${bookingData.nama_booking} No HP: ${bookingData.no_hp} Tanggal: ${bookingData.tanggal_booking} Jam: ${bookingData.jam_mulai} - ${bookingData.jam_selesai}`

                        messageWA.messages
                            .create({
                                from: 'whatsapp:+14155238886',
                                to: `whatsapp:${adminPhone}`,
                                body: message
                            })
                            .then(msg => console.log('Notifikasi Admin terkirim, SID:', msg.sid))
                            .catch(err => console.error('Gagal kirim WA ke admin:', err.message))

                            res.status(200).send('ok');
                        })
                });
            }
        });
    } catch(err) {
        console.error(err);
        res.status(500).send('error');
    }
});


module.exports = router