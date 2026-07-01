import React, { useEffect } from 'react';
import { Layout, Menu, Typography, Card, Row, Col, Statistic } from 'antd';
import { 
  FileTextOutlined, 
  UploadOutlined, 
  CheckCircleOutlined,
  BarChartOutlined 
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { modelService } from '../services/modelService';
import { ruleService } from '../services/ruleService';

const { Header, Sider, Content } = Layout;
const { Title } = Typography;

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [modelCount, setModelCount] = React.useState(0);
  const [ruleCount, setRuleCount] = React.useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [modelsRes, rulesRes] = await Promise.all([
        modelService.getModels(),
        ruleService.getRules()
      ]);
      setModelCount(modelsRes.data.length);
      setRuleCount(rulesRes.data.length);
    } catch (error) {
      console.error('加载数据失败:', error);
    }
  };

  const menuItems = [
    { key: 'dashboard', icon: <BarChartOutlined />, label: '仪表盘' },
    { key: 'rules', icon: <FileTextOutlined />, label: '规则管理', onClick: () => navigate('/rules') },
    { key: 'upload', icon: <UploadOutlined />, label: '模型上传', onClick: () => navigate('/models/upload') },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={200} theme="dark">
        <div style={{ padding: 16, color: 'white', fontSize: 18, fontWeight: 'bold' }}>
          BIM Checker
        </div>
        <Menu mode="inline" theme="dark" items={menuItems} defaultSelectedKeys={['dashboard']} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px' }}>
          <Title level={3} style={{ margin: 0, lineHeight: '64px' }}>
            仪表盘
          </Title>
        </Header>
        <Content style={{ padding: 24 }}>
          <Row gutter={16}>
            <Col span={8}>
              <Card>
                <Statistic 
                  title="模型总数" 
                  value={modelCount} 
                  prefix={<UploadOutlined />} 
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic 
                  title="规则总数" 
                  value={ruleCount} 
                  prefix={<FileTextOutlined />} 
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic 
                  title="校核次数" 
                  value={0} 
                  prefix={<CheckCircleOutlined />} 
                />
              </Card>
            </Col>
          </Row>
          
          <Card style={{ marginTop: 24 }} title="快速开始">
            <p>欢迎使用 BIM Checker 智能校核平台！</p>
            <p>您可以：</p>
            <ul>
              <li>在"规则管理"中创建和管理校核规则</li>
              <li>在"模型上传"中上传 IFC 模型文件</li>
              <li>执行自动化合规校核</li>
              <li>查看 3D 可视化校核结果</li>
            </ul>
          </Card>
        </Content>
      </Layout>
    </Layout>
  );
};

export default Dashboard;
