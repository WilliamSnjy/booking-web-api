require('dotenv').config()
const express = require('express')
const cors = require('cors')
const authenticateToken = require('./middleware/middleware')

const register = require('./auth/register')
const login = require('./auth/login')
const booking = require('./controllers/bookingRoutes')
const payment = require('./controllers/PaymentRoutes')

const app = express()

app.use(express.json());
app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use('/auth', register)
app.use('/auth', login)

app.use('/payment', payment)
app.use('/data', authenticateToken, booking)

module.exports = app;