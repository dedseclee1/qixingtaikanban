import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import NotFound from './pages/NotFound/NotFound';
import OverviewPage from './pages/OverviewPage/OverviewPage';
import UnitDetailPage from './pages/UnitDetailPage/UnitDetailPage';
import DataManagementPage from './pages/DataManagementPage/DataManagementPage';
import AmbiguitySplitPage from './pages/AmbiguitySplitPage/AmbiguitySplitPage';

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="unit/:unitId" element={<UnitDetailPage />} />
        <Route path="data-management" element={<DataManagementPage />} />
        <Route path="ambiguity-split" element={<AmbiguitySplitPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
