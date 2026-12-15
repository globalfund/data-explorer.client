import React from "react";
import Box from "@mui/material/Box";
import { Header } from "app/components/header";
import { Footer } from "app/components/footer";
import Container from "@mui/material/Container";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Outlet, useLocation } from "react-router-dom";
import { useUrlFilters } from "app/hooks/useUrlFilters";
import { useRouteListener } from "app/hooks/useRouteListener";
import { useScrollToAnchor } from "app/hooks/useScrollToAnchor";
import {
  ReportBuilderAssetPageHeader,
  ReportBuilderPageHeader,
} from "app/pages/report-builder/builder/components/header";
import { ActionTooltips } from "app/pages/report-builder/components/action-tooltips";

export const Page: React.FC = () => {
  useUrlFilters();
  useRouteListener();
  useScrollToAnchor();

  const location = useLocation();
  const isMobile = useMediaQuery("(max-width: 600px)");

  const inReportBuilder = React.useMemo(() => {
    return location.pathname.startsWith("/report-builder/");
  }, [location.pathname]);

  const exportMode = React.useMemo(() => {
    return location.pathname.includes("/export");
  }, [location.pathname]);

  const assetPreviewMode = React.useMemo(() => {
    return location.pathname.includes("/assets/");
  }, [location.pathname]);

  // Report Builder buttons name their action in a tooltip. Export views are
  // rendered for files, so they get none.
  const actionTooltips =
    location.pathname.startsWith("/report-builder") && !exportMode ? (
      <ActionTooltips />
    ) : null;

  if (inReportBuilder) {
    return (
      <React.Fragment>
        {actionTooltips}
        {exportMode ? null : assetPreviewMode ? (
          <React.Fragment>
            <Header />
            <ReportBuilderAssetPageHeader />
          </React.Fragment>
        ) : (
          <React.Fragment>
            <Header />
            {!(isMobile && location.pathname.endsWith("/edit")) && (
              <ReportBuilderPageHeader />
            )}
          </React.Fragment>
        )}
        <Box id="main" sx={{ width: "100%", minHeight: "100%" }}>
          <Outlet />
        </Box>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      {actionTooltips}
      <Header />
      <Container
        maxWidth="lg"
        disableGutters
        sx={{
          minHeight: "calc(100vh - 58px - 256px - 150px)",
          "@media (max-width: 1200px)": {
            padding: "0 16px",
          },
        }}
      >
        <Box id="main">
          <Outlet />
        </Box>
      </Container>
      <Footer />
    </React.Fragment>
  );
};
