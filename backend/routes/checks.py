from flask import Blueprint, request, jsonify
from app import db
from models.model import Model
from models.rule import Rule
from models.check_result import CheckResult
from services.check_engine import CheckEngine

checks_bp = Blueprint('checks', __name__)

# 延迟初始化校核引擎
def get_check_engine():
    return CheckEngine()

@checks_bp.route('/run', methods=['POST'])
def run_check():
    """执行校核"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        model_id = data.get('model_id')
        rule_ids = data.get('rule_ids', [])
        
        if not model_id:
            return jsonify({'code': 400, 'message': '缺少 model_id'}), 400
        
        if not rule_ids:
            return jsonify({'code': 400, 'message': '缺少 rule_ids'}), 400
        
        # 获取模型
        model = Model.query.get(model_id)
        if not model:
            return jsonify({'code': 404, 'message': '模型不存在'}), 404
        
        if model.status != 'parsed':
            return jsonify({'code': 400, 'message': '模型尚未解析或解析失败'}), 400
        
        # 获取规则
        rules = Rule.query.filter(Rule.id.in_(rule_ids)).all()
        if not rules:
            return jsonify({'code': 404, 'message': '规则不存在'}), 404
        
        # 执行校核
        engine = get_check_engine()
        results = engine.run_check(model.parsed_data, rules)
        
        # 保存校核结果
        check_results = []
        for result in results:
            check_result = CheckResult(
                model_id=model_id,
                rule_id=result['rule_id'],
                status=result['status'],
                violated_elements=result['violated_elements']
            )
            db.session.add(check_result)
            check_results.append(check_result.to_dict())
        
        db.session.commit()
        
        # 统计信息
        total_rules = len(results)
        passed_rules = sum(1 for r in results if r['status'] == 'pass')
        failed_rules = sum(1 for r in results if r['status'] == 'fail')
        
        return jsonify({
            'code': 200,
            'data': {
                'check_id': check_results[0]['id'] if check_results else None,
                'total_rules': total_rules,
                'passed_rules': passed_rules,
                'failed_rules': failed_rules,
                'results': results
            }
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'code': 500, 'message': str(e)}), 500

@checks_bp.route('/<int:check_id>', methods=['GET'])
def get_check_result(check_id):
    """获取校核结果"""
    try:
        check_result = CheckResult.query.get(check_id)
        
        if not check_result:
            return jsonify({'code': 404, 'message': '校核结果不存在'}), 404
        
        return jsonify({
            'code': 200,
            'data': check_result.to_dict()
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500

@checks_bp.route('/model/<int:model_id>', methods=['GET'])
def get_model_checks(model_id):
    """获取模型的校核历史"""
    try:
        check_results = CheckResult.query.filter_by(model_id=model_id).all()
        
        return jsonify({
            'code': 200,
            'data': [result.to_dict() for result in check_results]
        })
        
    except Exception as e:
        return jsonify({'code': 500, 'message': str(e)}), 500
