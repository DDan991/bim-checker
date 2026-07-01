import React, { useState } from 'react';
import { Layout, Upload, Button, message, Card, Progress, List } from 'antd';
import { UploadOutlined, InboxOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { modelService } from '../services/modelService';
import { Model } from '../types/model';

const { Header, Content } = Layout;
const { Dragger } = Upload;

const ModelUploader: React.FC = () => {
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [models, setModels] = useState<Model[]>([]);

  const uploadProps = {
    name: 'file',
    accept: '.ifc',
    beforeUpload: (file: File) => {
      const isIFC = file.name.toLowerCase().endsWith('.ifc');
      if (!isIFC) {
        message.error('只能上传 .ifc 格式文件!');
        return false;
      }
      return true;
    },
    customRequest: async ({ file, onSuccess, onError }: any) => {
      setUploading(true);
      try {
        const response = await modelService.uploadModel(file as File, '测试项目');
        setModels([response.data, ...models]);
        message.success(`${file.name} 上传成功`);
        onSuccess?.(response);
        navigate(`/models/${response.data.id}/view`);
      } catch (error: any) {
        message.error(`${file.name} 上传失败`);
        onError?.(error);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: '#fff', padding: '0 24px' }}>
        <h2>模型上传</h2>
      </Header>
      <Content style={{ padding: 24 }}>
        <Card title="上传 IFC 模型" style={{ marginBottom: 24 }}>
          <Dragger {...uploadProps}>
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
            <p className="ant-upload-hint">支持 .ifc 格式文件，单个文件不超过 200MB</p>
          </Dragger>
          {uploading && <Progress percent={50} status="active" style={{ marginTop: 16 }} />}
        </Card>

        <Card title="已上传的模型">
          <List
            dataSource={models}
            renderItem={(model) => (
              <List.Item
                actions={[
                  <Button 
                    type="link" 
                    onClick={() => navigate(`/models/${model.id}/view`)}
                  >
                    查看
                  </Button>
                ]}
              >
                <List.Item.Meta
                  title={model.model_name}
                  description={`状态: ${model.status} | 大小: ${(model.file_size || 0 / 1024 / 1024).toFixed(2)} MB`}
                />
              </List.Item>
            )}
          />
        </Card>
      </Content>
    </Layout>
  );
};

export default ModelUploader;
