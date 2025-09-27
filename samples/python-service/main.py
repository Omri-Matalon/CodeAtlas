#!/usr/bin/env python3
"""
A simple Python web service demo
"""

import os
import json
from datetime import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass

import requests
from flask import Flask, request, jsonify
from werkzeug.exceptions import BadRequest

app = Flask(__name__)

@dataclass
class User:
    id: str
    name: str
    email: str
    created_at: datetime

class UserService:
    def __init__(self):
        self.users: Dict[str, User] = {}
    
    def create_user(self, user_data: Dict) -> User:
        """Create a new user"""
        user_id = self._generate_id()
        user = User(
            id=user_id,
            name=user_data['name'],
            email=user_data['email'],
            created_at=datetime.now()
        )
        self.users[user_id] = user
        return user
    
    def get_user(self, user_id: str) -> Optional[User]:
        """Get user by ID"""
        return self.users.get(user_id)
    
    def validate_user_data(self, data: Dict) -> List[str]:
        """Validate user input data"""
        errors = []
        
        if not data.get('name'):
            errors.append('Name is required')
        
        if not data.get('email'):
            errors.append('Email is required')
        elif not self._is_valid_email(data['email']):
            errors.append('Invalid email format')
        
        return errors
    
    def _is_valid_email(self, email: str) -> bool:
        """Check if email is valid"""
        import re
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return re.match(pattern, email) is not None
    
    def _generate_id(self) -> str:
        """Generate a unique user ID"""
        import uuid
        return str(uuid.uuid4())

# Initialize service
user_service = UserService()

@app.route('/')
def home():
    """Home endpoint"""
    return jsonify({
        'message': 'Welcome to Python Demo API',
        'version': '1.0.0',
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/users', methods=['POST'])
def create_user():
    """Create a new user"""
    try:
        data = request.get_json()
        
        # Validate input
        errors = user_service.validate_user_data(data)
        if errors:
            return jsonify({'errors': errors}), 400
        
        # Create user
        user = user_service.create_user(data)
        
        return jsonify({
            'message': 'User created successfully',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'created_at': user.created_at.isoformat()
            }
        }), 201
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/users/<user_id>', methods=['GET'])
def get_user(user_id: str):
    """Get user by ID"""
    user = user_service.get_user(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    return jsonify({
        'id': user.id,
        'name': user.name,
        'email': user.email,
        'created_at': user.created_at.isoformat()
    })

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat()
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
