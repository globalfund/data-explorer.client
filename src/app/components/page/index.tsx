import React from "react";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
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

export const Page: React.FC = () => {
  useUrlFilters();
  const currentPath = useRouteListener();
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

  if (inReportBuilder) {
    return (
      <React.Fragment>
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
      {currentPath === "/opex" && (
        <>
          <Divider sx={{ width: "100vw" }} />
          <Container
            maxWidth="lg"
            disableGutters
            sx={{
              "@media (max-width: 1200px)": {
                padding: "0 16px",
              },
            }}
          >
            <Typography
              fontSize="14px"
              fontWeight="400"
              color="#373D43"
              padding="20px 0"
            >
              Operating expenditure, 2017-2026 · The Global Fund Data Explorer ·
              demonstration built with forecast 2026 data
            </Typography>
          </Container>
        </>
      )}
      <Footer />
    </React.Fragment>
  );
};
