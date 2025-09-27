const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { validateUser, processData } = require('./utils/validation');
const { connectDatabase } = require('./database/connection');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Database connection
connectDatabase();

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Express Demo API' });
});

app.post('/api/users', async (req, res) => {
  try {
    const userData = req.body;
    
    // Validate user input
    const validationResult = validateUser(userData);
    if (!validationResult.isValid) {
      return res.status(400).json({ error: validationResult.errors });
    }
    
    // Process the data
    const processedData = processData(userData);
    
    res.json({ 
      message: 'User created successfully',
      data: processedData 
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/users/:id', (req, res) => {
  const userId = req.params.id;
  
  // Simulate database query
  const user = {
    id: userId,
    name: 'John Doe',
    email: 'john@example.com'
  };
  
  res.json(user);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
