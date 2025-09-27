const validateUser = (userData) => {
  const errors = [];
  
  if (!userData.name || typeof userData.name !== 'string') {
    errors.push('Name is required and must be a string');
  }
  
  if (!userData.email || !isValidEmail(userData.email)) {
    errors.push('Valid email is required');
  }
  
  if (userData.age && (typeof userData.age !== 'number' || userData.age < 0)) {
    errors.push('Age must be a positive number');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const processData = (userData) => {
  // Simulate data processing
  return {
    ...userData,
    id: generateId(),
    createdAt: new Date().toISOString(),
    processed: true
  };
};

const generateId = () => {
  return Math.random().toString(36).substr(2, 9);
};

module.exports = {
  validateUser,
  processData,
  isValidEmail
};
