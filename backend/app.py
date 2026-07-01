# 不要在这里创建新的 db，而是从 app 模块导入
from app import db, create_app

if __name__ == '__main__':
    app = create_app()
    # 使用 use_reloader=False 避免 SQLAlchemy 上下文问题
    app.run(debug=True, use_reloader=False, host='0.0.0.0', port=5000)
