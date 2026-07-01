import React, { useEffect, useState } from 'react';
import { 
  Layout, Table, Button, Modal, Form, Input, Select, 
  message, Tag, Space, Card 
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { ruleService } from '../services/ruleService';
import { Rule } from '../types/rule';

const { Header, Content } = Layout;
const { TextArea } = Input;

const RuleManager: React.FC = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    setLoading(true);
    try {
      const response = await ruleService.getRules();
      setRules(response.data);
    } catch (error) {
      message.error('加载规则失败');
    } finally {
      setLoading(false);
    }
  };

  const handleExtract = async () => {
    const text = form.getFieldValue('description');
    if (!text) {
      message.warning('请先输入规范文本');
      return;
    }

    setExtracting(true);
    try {
      const response = await ruleService.extractRule({ text });
      form.setFieldsValue({
        json_content: JSON.stringify(response.data, null, 2)
      });
      message.success('AI 提取成功');
    } catch (error) {
      message.error('AI 提取失败');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      const ruleData = {
        ...values,
        json_content: typeof values.json_content === 'string' 
          ? JSON.parse(values.json_content) 
          : values.json_content
      };
      await ruleService.createRule(ruleData);
      message.success('规则创建成功');
      setModalVisible(false);
      form.resetFields();
      loadRules();
    } catch (error) {
      message.error('规则创建失败');
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await ruleService.updateRuleStatus(id, status as 'active' | 'inactive');
      message.success('状态更新成功');
      loadRules();
    } catch (error) {
      message.error('状态更新失败');
    }
  };

  const columns = [
    { title: '规则名称', dataIndex: 'rule_name', key: 'rule_name' },
    { title: '分类', dataIndex: 'category', key: 'category' },
    { 
      title: '状态', 
      dataIndex: 'status', 
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'red'}>
          {status === 'active' ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Rule) => (
        <Space>
          <Button 
            type="link" 
            onClick={() => handleStatusChange(record.id!, record.status === 'active' ? 'inactive' : 'active')}
          >
            {record.status === 'active' ? '禁用' : '启用'}
          </Button>
          <Button 
            type="link" 
            danger
            onClick={async () => {
              await ruleService.deleteRule(record.id!);
              message.success('删除成功');
              loadRules();
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>规则管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalVisible(true)}>
          新建规则
        </Button>
      </Header>
      <Content style={{ padding: 24 }}>
        <Card>
          <Table 
            columns={columns} 
            dataSource={rules} 
            loading={loading}
            rowKey="id"
          />
        </Card>

        <Modal
          title="新建规则"
          open={modalVisible}
          onCancel={() => setModalVisible(false)}
          footer={null}
          width={800}
        >
          <Form form={form} onFinish={handleSubmit} layout="vertical">
            <Form.Item name="rule_name" label="规则名称" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="category" label="分类">
              <Select>
                <Select.Option value="防火">防火</Select.Option>
                <Select.Option value="结构">结构</Select.Option>
                <Select.Option value="其他">其他</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="description" label="规范文本">
              <TextArea rows={4} placeholder="粘贴规范文本，然后点击 AI 提取" />
            </Form.Item>
            <Form.Item>
              <Button onClick={handleExtract} loading={extracting}>
                AI 智能提取
              </Button>
            </Form.Item>
            <Form.Item name="json_content" label="规则内容 (JSON)">
              <TextArea rows={8} placeholder="AI 提取结果或手动编辑 JSON" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit">
                保存规则
              </Button>
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
};

export default RuleManager;
