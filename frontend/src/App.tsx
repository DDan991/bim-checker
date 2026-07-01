import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import RuleManager from './pages/RuleManager';
import ModelUploader from './pages/ModelUploader';
import CheckResult from './pages/CheckResult';
import Viewer3D from './pages/Viewer3D';

const App: React.FC = () => {
  return (
    <ConfigProvider locale={zhCN}>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/rules" element={<RuleManager />} />
          <Route path="/models/upload" element={<ModelUploader />} />
          <Route path="/models/:id/view" element={<Viewer3D />} />
          <Route path="/checks/:id" element={<CheckResult />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </ConfigProvider>
  );
};

export default App;
