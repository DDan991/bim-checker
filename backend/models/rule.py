from app import db
from datetime import datetime

class Rule(db.Model):
    """规则模型"""
    __tablename__ = 'rules'
    
    id = db.Column(db.Integer, primary_key=True)
    rule_name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(100))
    json_content = db.Column(db.JSON, nullable=False)
    status = db.Column(db.String(20), default='active')
    created_by = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'rule_name': self.rule_name,
            'description': self.description,
            'category': self.category,
            'json_content': self.json_content,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
