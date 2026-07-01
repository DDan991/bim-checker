import React from 'react';
import { Layout, Card, Button } from 'antd';
import { useNavigate } from 'react-router-dom';

const { Header, Content } = Layout;

const CheckResult: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: '#fff', padding: '0 24px' }}>
        <h2>校核结果</h2>
      </Header>
      <Content style={{ padding: 24 }}>
        <Card>
          <p>校核结果详情页面（功能已集成到 Viewer3D 页面）</p>
          <Button type="primary" onClick={() => navigate('/dashboard')}>
            返回仪表盘
          </Button>
        </Card>
      </Content>
    </Layout>
  );
};

export default CheckResult;
