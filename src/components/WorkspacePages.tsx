import StoreDiagnosisPage from "./workspace/StoreDiagnosisPage";
import AdminPage from "./AdminPage";
import ProductAnimationWorkspacePage from "./workspace/ProductAnimationWorkspacePage";
import MenuDesignPage from "./MenuDesignPage";
import HistoryPanel from "./HistoryPanel";
import ImagePlazaPage from "./ImagePlazaPage";
import AnimationShowcasePage from "./AnimationShowcasePage";
import ImageResizePage from "./ImageResizePage";
import AdminGatewayMonitor from "./admin/AdminGatewayMonitor";
import BrandStoryWorkspacePage from "./workspace/BrandStoryWorkspacePage";
import DataAnalysisWorkspacePage from "./workspace/DataAnalysisWorkspacePage";
import DetailPageWorkspacePage from "./workspace/DetailPageWorkspacePage";
import ImageEditWorkspacePage from "./workspace/ImageEditWorkspacePage";
import PackageImageWorkspacePage from "./workspace/PackageImageWorkspacePage";
import PictureWallWorkspacePage from "./workspace/PictureWallWorkspacePage";
import PSignboardWorkspacePage from "./workspace/PSignboardWorkspacePage";
import ProductBatchWorkspacePage from "./workspace/ProductBatchWorkspacePage";
import ProductImageWorkspacePage from "./workspace/ProductImageWorkspacePage";
import ProductTableWorkspacePage from "./workspace/ProductTableWorkspacePage";
import ThreePieceWorkspacePage from "./workspace/ThreePieceWorkspacePage";
import VideoSignboardWorkspacePage from "./workspace/VideoSignboardWorkspacePage";
import type { GenerationWorkspace } from "../hooks/useGenerationWorkspace";

interface Props {
  workspace: GenerationWorkspace;
}

function CapacityNotice({ workspace }: Props) {
  if (!workspace.generationCapacityFull) return null;
  return (
    <div className="concurrency-notice" role="status" aria-live="polite">
      当前账号已有 {workspace.activeGenerationTaskCount}/{workspace.generationTaskLimit} 个任务进行中，请等待一个任务完成后再提交新的生图。
    </div>
  );
}

export default function WorkspacePages({ workspace }: Props) {
  if (workspace.tab === "productGif") {
    return <ProductAnimationWorkspacePage workspace={workspace.productAnimation} />;
  }
  if (workspace.tab === "storeDiagnosis") {
    return <div className="page page--single">
      <CapacityNotice workspace={workspace} />
      <StoreDiagnosisPage workspace={workspace.storeDiagnosis} full={workspace.generationCapacityFull} />
    </div>;
  }
  if (workspace.tab === "menuDesign") {
    return <div className="page menu-design-page">
      <CapacityNotice workspace={workspace} />
      <MenuDesignPage workspace={workspace.menuDesign} globalBusy={workspace.generationCapacityFull} />
    </div>;
  }
  if (workspace.tab === "avatarStorefront") {
    return (
      <div className="page">
        <CapacityNotice workspace={workspace} />
        <ThreePieceWorkspacePage
          slots={workspace.threePieceSlots}
          elapsed={workspace.elapsed}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "productImage") {
    return (
      <div className="page">
        <CapacityNotice workspace={workspace} />
        <ProductImageWorkspacePage
          slots={workspace.productImageSlots}
          elapsed={workspace.elapsed}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "productBatch") {
    return (
      <div className="page">
        <CapacityNotice workspace={workspace} />
        <ProductBatchWorkspacePage
          slots={workspace.productBatchSlots}
          elapsed={workspace.elapsed}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "productTable") {
    return (
      <div className="page">
        <CapacityNotice workspace={workspace} />
        <ProductTableWorkspacePage
          slots={workspace.productTableSlots}
          elapsed={workspace.elapsed}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "packageImage") {
    return (
      <div className="page">
        <CapacityNotice workspace={workspace} />
        <PackageImageWorkspacePage
          slots={workspace.packageImageSlots}
          elapsed={workspace.elapsed}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "pictureWall") {
    return (
      <div className="page picture-wall-page">
        <CapacityNotice workspace={workspace} />
        <PictureWallWorkspacePage
          slots={workspace.pictureWallSlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "pSignboard") {
    return (
      <div className="page page--single picture-wall-page">
        <CapacityNotice workspace={workspace} />
        <PSignboardWorkspacePage
          slots={workspace.pSignboardSlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "videoSignboard") {
    return (
      <div className="page page--single">
        <VideoSignboardWorkspacePage />
      </div>
    );
  }

  if (workspace.tab === "imageEdit") {
    return (
      <div className="page image-edit-page">
        <CapacityNotice workspace={workspace} />
        <ImageEditWorkspacePage
          slots={workspace.imageEditSlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "detailPage") {
    return (
      <div className="page picture-wall-page">
        <CapacityNotice workspace={workspace} />
        <DetailPageWorkspacePage
          slots={workspace.detailPageSlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "brandStory") {
    return (
      <div className="page brand-story-page">
        <CapacityNotice workspace={workspace} />
        <BrandStoryWorkspacePage
          slots={workspace.brandStorySlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "dataAnalysis") {
    return (
      <div className="page picture-wall-page">
        <CapacityNotice workspace={workspace} />
        <DataAnalysisWorkspacePage
          slots={workspace.dataAnalysisSlots}
          globalBusy={workspace.generationCapacityFull}
        />
      </div>
    );
  }

  if (workspace.tab === "history") {
    const cloudHistoryProps = workspace.historyUsesCloud
      ? {
          totalCount: workspace.historyTotalCount,
          page: workspace.historyPage,
          loading: workspace.historyLoading,
          onPageChange: workspace.setHistoryPage,
        }
      : {};
    return (
      <div className="page page--single">
        <HistoryPanel
          entries={workspace.historyEntries}
          {...cloudHistoryProps}
        />
      </div>
    );
  }

  if (workspace.tab === "gatewayMonitor") {
    return (
      <div className="page page--single">
        <AdminGatewayMonitor />
      </div>
    );
  }

  if (workspace.tab === "imageResize") {
    return (
      <div className="page page--single image-resize-page-shell">
        <ImageResizePage />
      </div>
    );
  }

  if (workspace.tab === "imagePlaza") {
    return (
      <div className="page page--single">
        <ImagePlazaPage />
      </div>
    );
  }

  if (workspace.tab === "animationShowcase") {
    return (
      <div className="page page--single">
        <AnimationShowcasePage />
      </div>
    );
  }

  if (workspace.tab === "admin") {
    return (
      <div className="page page--single">
        <AdminPage />
      </div>
    );
  }

  return assertNever(workspace.tab);
}

function assertNever(value: never): never {
  throw new Error(`未注册的工作区页面：${String(value)}`);
}
