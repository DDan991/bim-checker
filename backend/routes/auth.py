from flask import Blueprint, request, jsonify
from app import db
from models.user import User
import jwt
from datetime import datetime, timedelta
from config import Config

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    """用户注册"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        required_fields = ['username', 'email', 'password']
        for field in required_fields:
            if field not in data:
                return jsonify({'code': 400, 'message': f'缺少必填字段: {field}'}), 400
        
        # 检查用户名是否已存在
        if User.query.filter_by(username=data['username']).first():
            return jsonify({'code': 400, 'message': '用户名已存在'}), 400
        
        # 检查邮箱是否已存在
        if User.query.filter_by(email=data['email']).first():
            return jsonify({'code': 400, 'message': '邮箱已被注册'}), 400
        
        # 创建用户
        user = User(
            username=data['username'],
            email=data['email'],
            role=data.get('role', 'designer')
        )
        user.set_password(data['password'])
        
        db.session.add(user)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'data': user.to_dict(),
            'message': '注册成功'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    """用户登录"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        if 'username' not in data or 'password' not in data:
            return jsonify({'code': 400, 'message': '缺少用户名或密码'}), 400
        
        # 查找用户
        user = User.query.filter_by(username=data['username']).first()
        
        if not user or not user.check_password(data['password']):
            return jsonify({'code': 401, 'message': '用户名或密码错误'}), 401
        
        # 生成 JWT Token
        token = jwt.encode({
            'user_id': user.id,
            'username': user.username,
            'role': user.role,
            'exp': datetime.utcnow() + timedelta(seconds=Config.JWT_ACCESS_TOKEN_EXPIRES)
        }, Config.JWT_SECRET_KEY, algorithm='HS256')
        
        return jsonify({
            'code': 200,
            'data': {
                'token': token,
                'user': user.to_dict()
            }
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500
