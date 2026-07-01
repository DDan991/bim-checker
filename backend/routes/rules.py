from flask import Blueprint, request, jsonify, current_app
from models.rule import Rule
from services.ai_service import AIService

rules_bp = Blueprint('rules', __name__)

# 延迟初始化 AI 服务
def get_ai_service():
    return AIService()

@rules_bp.route('/extract', methods=['POST'])
def extract_rule():
    """AI 规范提取"""
    try:
        data = request.get_json()
        text = data.get('text', '')
        
        if not text:
            return jsonify({'code': 400, 'message': '规范文本不能为空'}), 400
        
        # 调用 AI 服务提取规则
        ai_service = get_ai_service()
        rule_data = ai_service.extract_rule(text)
        
        return jsonify({
            'code': 200,
            'data': rule_data
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@rules_bp.route('', methods=['POST'])
def create_rule():
    """创建规则"""
    try:
        db = current_app.extensions['sqlalchemy']
        data = request.get_json()
        
        # 验证必填字段
        required_fields = ['rule_name', 'json_content']
        for field in required_fields:
            if field not in data:
                return jsonify({'code': 400, 'message': f'缺少必填字段: {field}'}), 400
        
        # 创建规则
        rule = Rule(
            rule_name=data['rule_name'],
            description=data.get('description', ''),
            category=data.get('category', ''),
            json_content=data['json_content'],
            status=data.get('status', 'active'),
            created_by=data.get('created_by', 1)  # 临时硬编码，后续从 JWT 获取
        )
        
        db.session.add(rule)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'data': rule.to_dict()
        })
        
    except Exception as e:
        db = current_app.extensions['sqlalchemy']
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500

@rules_bp.route('', methods=['GET'])
def get_rules():
    """获取规则列表"""
    try:
        # 确保在应用上下文中
        with current_app.app_context():
            # 查询参数
            category = request.args.get('category')
            status = request.args.get('status', 'active')
            
            print(f"DEBUG: 开始查询规则, category={category}, status={status}")
            
            query = Rule.query
            
            if category:
                query = query.filter(Rule.category == category)
            if status:
                query = query.filter(Rule.status == status)
            
            rules = query.order_by(Rule.created_at.desc()).all()
            
            print(f"DEBUG: 查询成功, 找到 {len(rules)} 条规则")
            
            return jsonify({
                'code': 200,
                'data': [rule.to_dict() for rule in rules]
            })
        
    except Exception as e:
        print(f"ERROR: 获取规则失败 - {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'code': 500, 'message': str(e)}), 500

@rules_bp.route('/<int:rule_id>', methods=['GET'])
def get_rule(rule_id):
    """获取单个规则"""
    try:
        rule = Rule.query.get(rule_id)
        
        if not rule:
            return jsonify({'code': 404, 'message': '规则不存在'}), 404
        
        return jsonify({
            'code': 200,
            'data': rule.to_dict()
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@rules_bp.route('/<int:rule_id>/status', methods=['PATCH'])
def update_rule_status(rule_id):
    """更新规则状态"""
    try:
        rule = Rule.query.get(rule_id)
        
        if not rule:
            return jsonify({'code': 404, 'message': '规则不存在'}), 404
        
        data = request.get_json()
        new_status = data.get('status')
        
        if new_status not in ['active', 'inactive']:
            return jsonify({'code': 400, 'message': '无效的状态值'}), 400
        
        rule.status = new_status
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'data': rule.to_dict()
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500

@rules_bp.route('/<int:rule_id>', methods=['DELETE'])
def delete_rule(rule_id):
    """删除规则"""
    try:
        rule = Rule.query.get(rule_id)
        
        if not rule:
            return jsonify({'code': 404, 'message': '规则不存在'}), 404
        
        db.session.delete(rule)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '规则删除成功'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500
