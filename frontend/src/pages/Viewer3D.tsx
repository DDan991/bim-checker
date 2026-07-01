import React, { useEffect, useState, useMemo } from 'react';
import { Layout, Button, message, Spin, Card, Tag, Tooltip, Drawer, List } from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { modelService } from '../services/modelService';
import { checkService } from '../services/checkService';
import { ruleService } from '../services/ruleService';
import { ParsedData } from '../types/model';
import { CheckRunResponse, CheckResultDetail } from '../types/check';
import IFCViewer, { SelectedElement } from '../components/IFCViewer';

const { Header, Content } = Layout;

const Viewer3D: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [checkResult, setCheckResult] = useState<CheckRunResponse | null>(null);
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  useEffect(() => {
    if (id) {
      loadModelData(parseInt(id));
    }
  }, [id]);

  const loadModelData = async (modelId: number) => {
    setLoading(true);
    try {
      const response = await modelService.getParsedData(modelId);
      setParsedData(response.data);
      message.success('模型数据加载成功');
    } catch (error) {
      message.error('加载模型数据失败');
    } finally {
      setLoading(false);
    }
  };

  const runCheck = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const rulesResponse = await ruleService.getRules({ status: 'active' });
      const ruleIds = rulesResponse.data.map(r => r.id!).filter(rid => rid !== undefined);

      if (ruleIds.length === 0) {
        message.warning('没有可用的校核规则');
        setLoading(false);
        return;
      }

      const result = await checkService.runCheck({
        model_id: parseInt(id),
        rule_ids: ruleIds,
      });

      setCheckResult(result);
      message.success(
        `校核完成：${result.data.passed_rules} 通过，${result.data.failed_rules} 失败`
      );
    } catch (error: any) {
      message.error('校核失败: ' + (error.message || '未知错误'));
    } finally {
      setLoading(false);
    }
  };

  // 从校核结果中提取所有违规构件的 expressID（这里用 global_id 做映射）
  // 注意：IFC 中 expressID 与 global_id 不同，此处用 element_name 做近似匹配
  const violatedExpressIds = useMemo<number[]>(() => {
    if (!checkResult || !parsedData) return [];
    const violatedGlobalIds = new Set<string>();
    checkResult.data.results
      .filter(r => r.status === 'fail')
      .forEach(r => r.violated_elements.forEach(v => violatedGlobalIds.add(v.global_id)));

    // 从 parsedData 中找到对应元素的索引作为 expressID 近似值
    return parsedData.elements
      .map((el, idx) => (violatedGlobalIds.has(el.global_id) ? idx : -1))
      .filter(i => i >= 0);
  }, [checkResult, parsedData]);

  const failedResults = useMemo<CheckResultDetail[]>(() => {
    if (!checkResult) return [];
    return checkResult.data.results.filter(r => r.status === 'fail');
  }, [checkResult]);

  const passedCount = checkResult?.data.passed_rules ?? 0;
  const failedCount = checkResult?.data.failed_rules ?? 0;
  const totalCount = checkResult?.data.total_rules ?? 0;

  const handleElementSelect = (el: SelectedElement | null) => {
    setSelectedElement(el);
    if (el) setDrawerVisible(true);
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      {/* ── 顶栏 ── */}
      <Header
        style={{
          background: '#fff',
          padding: '0 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #f0f0f0',
          height: 56,
          lineHeight: '56px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Tooltip title="返回仪表盘">
            <Button
              icon={<ArrowLeftOutlined />}
              type="text"
              onClick={() => navigate('/dashboard')}
            />
          </Tooltip>
          <h3 style={{ margin: 0, fontWeight: 600 }}>3D 模型查看器</h3>
          {parsedData && (
            <Tag color="blue" style={{ marginLeft: 8 }}>
              共 {parsedData.total_count} 个构件
            </Tag>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            onClick={runCheck}
            disabled={!parsedData || loading}
          >
            执行校核
          </Button>
        </div>
      </Header>

      {/* ── 主体 ── */}
      <Content style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 3D 视图区域 */}
        <div
          style={{
            flex: 1,
            minHeight: 520,
            background: '#e8ecf1',
            borderRadius: 8,
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <Spin spinning={loading && !parsedData}>
            <div style={{ width: '100%', height: 520 }}>
              {id ? (
                <IFCViewer
                  modelId={parseInt(id)}
                  highlightExpressIds={violatedExpressIds}
                  onElementSelect={handleElementSelect}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#bbb',
                  }}
                >
                  未指定模型 ID
                </div>
              )}
            </div>
          </Spin>
        </div>

        {/* ── 校核结果摘要 ── */}
        {checkResult && (
          <Card
            size="small"
            title={
              <span>
                <InfoCircleOutlined style={{ marginRight: 8 }} />
                校核结果
              </span>
            }
            extra={
              <span style={{ fontSize: 13, color: '#888' }}>
                共 {totalCount} 条规则
              </span>
            }
          >
            <div style={{ display: 'flex', gap: 24, marginBottom: 12 }}>
              <Tag icon={<CheckCircleOutlined />} color="success" style={{ fontSize: 13, padding: '4px 12px' }}>
                通过 {passedCount}
              </Tag>
              <Tag icon={<CloseCircleOutlined />} color="error" style={{ fontSize: 13, padding: '4px 12px' }}>
                失败 {failedCount}
              </Tag>
            </div>

            {failedResults.length > 0 && (
              <>
                <div style={{ fontWeight: 500, marginBottom: 8, color: '#ff4d4f' }}>
                  违规规则详情
                </div>
                <List
                  size="small"
                  dataSource={failedResults}
                  renderItem={(result) => (
                    <List.Item>
                      <List.Item.Meta
                        title={<span style={{ fontWeight: 500 }}>{result.rule_name}</span>}
                        description={
                          <ul style={{ margin: '4px 0 0 0', paddingLeft: 18 }}>
                            {result.violated_elements.map((elem, idx) => (
                              <li key={idx} style={{ color: '#666', fontSize: 13 }}>
                                <span style={{ color: '#333', fontWeight: 500 }}>
                                  {elem.element_name || elem.global_id}
                                </span>
                                ：{elem.violation_reason}
                              </li>
                            ))}
                          </ul>
                        }
                      />
                    </List.Item>
                  )}
                />
              </>
            )}
          </Card>
        )}
      </Content>

      {/* ── 构件信息抽屉 ── */}
      <Drawer
        title="构件信息"
        placement="right"
        width={320}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
      >
        {selectedElement && (
          <div>
            <p><strong>Express ID：</strong>{selectedElement.expressId}</p>
            {parsedData && parsedData.elements[selectedElement.expressId] && (
              <>
                <p><strong>类型：</strong>{parsedData.elements[selectedElement.expressId].type}</p>
                <p><strong>名称：</strong>{parsedData.elements[selectedElement.expressId].name}</p>
                <p><strong>Global ID：</strong>{parsedData.elements[selectedElement.expressId].global_id}</p>
                {parsedData.elements[selectedElement.expressId].attributes && (
                  <div>
                    <strong>属性：</strong>
                    <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 6, fontSize: 12, overflow: 'auto' }}>
                      {JSON.stringify(parsedData.elements[selectedElement.expressId].attributes, null, 2)}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Drawer>
    </Layout>
  );
};

export default Viewer3D;
