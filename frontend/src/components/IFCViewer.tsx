import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three-stdlib';
import { IFCLoader } from 'web-ifc-three/IFCLoader';
import { IfcAPI } from 'web-ifc';
import { modelService } from '../services/modelService';

// ─── 修复 web-ifc worker 文件路径问题 ──────────────────────────────────────
// web-ifc 的 locateFile 仅对 .wasm 文件使用 wasmPath，worker.js 文件使用基于
// 页面 URL 的 scriptDirectory（如 /models/1/），导致 404 返回 HTML。
// 通过 monkey-patch Init 方法，让所有文件（wasm + worker）都从 /web-ifc/ 加载。
const WASM_DIR = '/web-ifc/';
const _originalInit = IfcAPI.prototype.Init;
IfcAPI.prototype.Init = function (_handler?: any) {
  return _originalInit.call(this, (path: string) => WASM_DIR + path);
};

export interface SelectedElement {
  expressId: number;
  type?: string;
  name?: string;
}

interface IFCViewerProps {
  modelId?: number;
  /** 需要高亮的 expressID 列表（用于校核违规构件高亮） */
  highlightExpressIds?: number[];
  /** 高亮颜色，默认红色 */
  highlightColor?: THREE.ColorRepresentation;
  /** 选中元素回调 */
  onElementSelect?: (element: SelectedElement | null) => void;
}

const IFCViewer: React.FC<IFCViewerProps> = ({
  modelId,
  highlightExpressIds = [],
  highlightColor = 0xff4444,
  onElementSelect,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);

  // Three.js 核心引用
  const sceneRef = useRef<THREE.Scene>();
  const cameraRef = useRef<THREE.PerspectiveCamera>();
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const controlsRef = useRef<OrbitControls>();
  const ifcLoaderRef = useRef<IFCLoader>();
  const ifcModelRef = useRef<THREE.Object3D>();
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const animFrameRef = useRef<number>();

  // 元素原始材质缓存
  const originalMaterialsRef = useRef<Map<number, THREE.Material | THREE.Material[]>>(new Map());

  // ──────────────────────── 初始化场景 ────────────────────────
  const initScene = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe8ecf1);
    sceneRef.current = scene;

    // 相机
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 10000);
    camera.position.set(80, 80, 80);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // 渲染器
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 轨道控制器
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    controls.minDistance = 5;
    controls.maxDistance = 2000;
    controlsRef.current = controls;

    // ── 灯光 ──
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight1.position.set(100, 150, 80);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 2048;
    dirLight1.shadow.mapSize.height = 2048;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight2.position.set(-80, 60, -60);
    scene.add(dirLight2);

    const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x8899aa, 0.4);
    scene.add(hemiLight);

    // ── 网格辅助 ──
    const gridHelper = new THREE.GridHelper(200, 40, 0xaaaaaa, 0xcccccc);
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.5;
    scene.add(gridHelper);

    // ── 坐标轴辅助 ──
    const axesHelper = new THREE.AxesHelper(30);
    scene.add(axesHelper);

    // ── IFC Loader ──
    const ifcLoader = new IFCLoader();
    ifcLoader.ifcManager.setWasmPath('/web-ifc/');
    ifcLoaderRef.current = ifcLoader;

    // ── 动画循环 ──
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // ── 窗口 resize ──
    const onResize = () => {
      if (!container || !camera || !renderer) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ── 点击选中 ──
    const onClick = (e: MouseEvent) => {
      if (!container || !camera || !scene || !ifcModelRef.current) return;
      const rect = container.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const intersects = raycasterRef.current.intersectObject(ifcModelRef.current, true);

      if (intersects.length > 0) {
        const hit = intersects[0].object as THREE.Mesh;
        const expressId = (hit as any).expressID;
        if (expressId !== undefined && onElementSelect) {
          onElementSelect({ expressId });
        }
      } else {
        onElementSelect?.(null);
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    // 清理引用存储
    (container as any).__viewerCleanup = () => {
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('click', onClick);
    };
  }, [onElementSelect]);

  // ──────────────────────── 加载 IFC 模型 ────────────────────────
  const loadIFCModel = useCallback(async (id: number) => {
    if (!ifcLoaderRef.current || !sceneRef.current) return;

    setLoading(true);
    setLoadProgress(0);
    setError(null);

    try {
      // 移除旧模型
      disposeModel();

      // 从后端获取 IFC 文件 URL
      const res = await modelService.getFileUrl(id);
      const fileUrl = res.url;

      // 加载 IFC 文件
      const ifcModel = (await ifcLoaderRef.current.loadAsync(fileUrl, (event: ProgressEvent) => {
        if (event.lengthComputable) {
          setLoadProgress(Math.round((event.loaded / event.total) * 100));
        }
      })) as THREE.Object3D;

      // 缓存原始材质，设置阴影
      ifcModel.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const eid = (mesh as any).expressID;
          if (eid !== undefined) {
            originalMaterialsRef.current.set(eid, mesh.material);
          }
        }
      });

      // 居中缩放模型
      const box = new THREE.Box3().setFromObject(ifcModel);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = maxDim > 0 ? 80 / maxDim : 1;
      ifcModel.scale.setScalar(scale);
      ifcModel.position.sub(center.clone().multiplyScalar(scale));

      sceneRef.current.add(ifcModel);
      ifcModelRef.current = ifcModel;

      // 调整相机
      fitCameraToModel();

      setModelLoaded(true);
      setLoading(false);
    } catch (err: any) {
      console.error('加载 IFC 模型失败:', err);
      setError(err.message || '加载模型失败');
      setLoading(false);
    }
  }, []);

  // ──────────────────────── 高亮违规构件 ────────────────────────
  useEffect(() => {
    if (!ifcModelRef.current) return;

    // 先恢复所有材质
    ifcModelRef.current.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const eid = (mesh as any).expressID;
        if (eid !== undefined && originalMaterialsRef.current.has(eid)) {
          mesh.material = originalMaterialsRef.current.get(eid)!;
        }
      }
    });

    // 高亮指定 expressID
    if (highlightExpressIds.length > 0) {
      const highlightSet = new Set(highlightExpressIds);
      ifcModelRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const eid = (mesh as any).expressID;
          if (eid !== undefined && highlightSet.has(eid)) {
            mesh.material = new THREE.MeshStandardMaterial({
              color: highlightColor,
              emissive: new THREE.Color(highlightColor).multiplyScalar(0.3),
              transparent: true,
              opacity: 0.95,
              side: THREE.DoubleSide,
            });
          }
        }
      });
    }
  }, [highlightExpressIds, highlightColor, modelLoaded]);

  // ──────────────────────── 工具方法 ────────────────────────
  const fitCameraToModel = () => {
    if (!ifcModelRef.current || !cameraRef.current || !controlsRef.current) return;
    const box = new THREE.Box3().setFromObject(ifcModelRef.current);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const dist = maxDim * 1.8;

    cameraRef.current.position.set(center.x + dist * 0.5, center.y + dist * 0.4, center.z + dist * 0.5);
    controlsRef.current.target.copy(center);
    controlsRef.current.update();
  };

  const resetView = () => {
    fitCameraToModel();
  };

  const disposeModel = () => {
    if (ifcModelRef.current && sceneRef.current) {
      sceneRef.current.remove(ifcModelRef.current);
      ifcModelRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
        }
      });
      originalMaterialsRef.current.clear();
      ifcModelRef.current = undefined;
      setModelLoaded(false);
    }
  };

  const cleanup = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const container = containerRef.current;
    if (container && (container as any).__viewerCleanup) {
      (container as any).__viewerCleanup();
    }

    disposeModel();

    if (rendererRef.current && container) {
      container.removeChild(rendererRef.current.domElement);
      rendererRef.current.dispose();
    }
    controlsRef.current?.dispose();
  };

  // ──────────────────────── 生命周期 ────────────────────────
  useEffect(() => {
    initScene();
    return () => cleanup();
  }, []);

  useEffect(() => {
    if (modelId && ifcLoaderRef.current) {
      loadIFCModel(modelId);
    }
  }, [modelId]);

  // ──────────────────────── 渲染 ────────────────────────
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', cursor: 'grab' }}
      />

      {/* 工具栏 */}
      {modelLoaded && (
        <div style={{
          position: 'absolute',
          top: 12,
          right: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}>
          <button
            onClick={resetView}
            title="重置视角"
            style={{
              width: 36,
              height: 36,
              border: '1px solid #d9d9d9',
              borderRadius: 6,
              background: '#fff',
              cursor: 'pointer',
              fontSize: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ⟲
          </button>
        </div>
      )}

      {/* 加载遮罩 */}
      {loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(255,255,255,0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}>
          <div style={{
            width: 200,
            height: 6,
            background: '#e0e0e0',
            borderRadius: 3,
            overflow: 'hidden',
          }}>
            <div style={{
              width: `${loadProgress}%`,
              height: '100%',
              background: '#1890ff',
              borderRadius: 3,
              transition: 'width 0.3s',
            }} />
          </div>
          <span style={{ color: '#555', fontSize: 14 }}>
            正在加载模型... {loadProgress > 0 ? `${loadProgress}%` : ''}
          </span>
        </div>
      )}

      {/* 错误提示 */}
      {error && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(255,255,255,0.9)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}>
          <span style={{ color: '#ff4d4f', fontSize: 16, fontWeight: 600 }}>加载失败</span>
          <span style={{ color: '#999', fontSize: 13 }}>{error}</span>
        </div>
      )}

      {/* 空状态 */}
      {!modelId && !loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#bbb',
          fontSize: 15,
        }}>
          请选择模型以查看 3D 视图
        </div>
      )}
    </div>
  );
};

export default IFCViewer;
