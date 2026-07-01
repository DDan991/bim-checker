from flask import Blueprint, request, jsonify
from app import db
from models.model import Model
from services.ifc_parser import IFCParser
from services.storage_service import StorageService
import os
import uuid
from datetime import datetime

models_bp = Blueprint('models', __name__)

# 延迟初始化服务
def get_ifc_parser():
    return IFCParser()

def get_storage_service():
    return StorageService()

@models_bp.route('/<int:model_id>/file-url', methods=['GET'])
def get_model_file_url(model_id):
    """获取模型文件的访问 URL"""
    try:
        model = Model.query.get_or_404(model_id)
        
        # 从存储服务获取文件 URL
        storage = get_storage_service()
        file_url = storage.get_file_url(model.file_path)
        
        return jsonify({
            'code': 200,
            'url': file_url
        })
        
    except Exception as e:
        print(f"ERROR: 获取文件 URL 失败 - {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'code': 500,
            'message': f'获取文件 URL 失败: {str(e)}'
        }), 500

@models_bp.route('/upload', methods=['POST'])
def upload_model():
    """上传 IFC 模型"""
    try:
        # 检查文件
        if 'file' not in request.files:
            return jsonify({'code': 400, 'message': '未找到上传文件'}), 400
        
        file = request.files['file']
        project_name = request.form.get('project_name', '')
        
        if file.filename == '':
            return jsonify({'code': 400, 'message': '未选择文件'}), 400
        
        # 验证文件类型
        if not file.filename.lower().endswith('.ifc'):
            return jsonify({'code': 400, 'message': '仅支持 .ifc 格式文件'}), 400
        
        # 生成唯一文件名
        file_ext = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        
        # 保存到临时目录
        temp_dir = '/tmp/uploads'
        os.makedirs(temp_dir, exist_ok=True)
        temp_path = os.path.join(temp_dir, unique_filename)
        file.save(temp_path)
        
        # 上传到 MinIO
        storage = get_storage_service()
        storage.upload_file(temp_path, unique_filename)
        
        # 获取文件大小
        file_size = os.path.getsize(temp_path)
        
        # 创建数据库记录
        model = Model(
            model_name=file.filename,
            file_path=unique_filename,
            file_size=file_size,
            project_name=project_name,
            status='pending',
            upload_user_id=1  # 临时硬编码，后续从 JWT 获取
        )
        
        db.session.add(model)
        db.session.commit()
        
        # 异步解析模型（这里简化为同步）
        try:
            parser = get_ifc_parser()
            parsed_data = parser.parse_file(temp_path)
            model.status = 'parsed'
            model.parsed_data = parsed_data
            model.parsed_at = datetime.utcnow()
            db.session.commit()
        except Exception as e:
            model.status = 'failed'
            db.session.commit()
            # 删除失败的文件
            storage.delete_file(unique_filename)
            os.remove(temp_path)
            return jsonify({'code': 500, 'message': f'模型解析失败: {str(e)}'}), 500
        
        # 清理临时文件
        os.remove(temp_path)
        
        return jsonify({
            'code': 200,
            'data': model.to_dict()
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500

@models_bp.route('', methods=['GET'])
def get_models():
    """获取模型列表"""
    try:
        # 查询参数
        project_name = request.args.get('project_name')
        status = request.args.get('status')
        
        query = Model.query
        
        if project_name:
            query = query.filter(Model.project_name == project_name)
        if status:
            query = query.filter(Model.status == status)
        
        models = query.order_by(Model.created_at.desc()).all()
        
        return jsonify({
            'code': 200,
            'data': [model.to_dict() for model in models]
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@models_bp.route('/<int:model_id>', methods=['GET'])
def get_model(model_id):
    """获取单个模型"""
    try:
        model = Model.query.get(model_id)
        
        if not model:
            return jsonify({'code': 404, 'message': '模型不存在'}), 404
        
        return jsonify({
            'code': 200,
            'data': model.to_dict()
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@models_bp.route('/<int:model_id>/parsed-data', methods=['GET'])
def get_parsed_data(model_id):
    """获取模型解析数据"""
    try:
        model = Model.query.get(model_id)
        
        if not model:
            return jsonify({'code': 404, 'message': '模型不存在'}), 404
        
        if model.status != 'parsed':
            return jsonify({'code': 400, 'message': '模型尚未解析或解析失败'}), 400
        
        return jsonify({
            'code': 200,
            'data': model.parsed_data
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@models_bp.route('/<int:model_id>', methods=['DELETE'])
def delete_model(model_id):
    """删除模型"""
    try:
        model = Model.query.get(model_id)
        
        if not model:
            return jsonify({'code': 404, 'message': '模型不存在'}), 404
        
        # 删除存储中的文件
        storage = get_storage_service()
        storage.delete_file(model.file_path)
        
        # 删除数据库记录
        db.session.delete(model)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '模型删除成功'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500
