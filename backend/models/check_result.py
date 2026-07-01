from app import db
from datetime import datetime

class CheckResult(db.Model):
    """校核结果模型"""
    __tablename__ = 'check_results'
    
    id = db.Column(db.Integer, primary_key=True)
    model_id = db.Column(db.Integer, db.ForeignKey('models.id'), nullable=False)
    rule_id = db.Column(db.Integer, db.ForeignKey('rules.id'), nullable=False)
    status = db.Column(db.String(20), nullable=False)
    violated_elements = db.Column(db.JSON)
    violation_details = db.Column(db.Text)
    checked_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # 关系
    model = db.relationship('Model', backref='check_results')
    rule = db.relationship('Rule', backref='check_results')
    
    def to_dict(self):
        return {
            'id': self.id,
            'model_id': self.model_id,
            'rule_id': self.rule_id,
            'status': self.status,
            'violated_elements': self.violated_elements,
            'violation_details': self.violation_details,
            'checked_at': self.checked_at.isoformat() if self.checked_at else None
        }
