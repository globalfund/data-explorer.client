import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import React from "react";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import ArrowUpDown from "app/assets/vectors/ArrowUpDown.svg?react";
import { ChartProperty } from "app/state/api/action-reducers/report-builder/sync";
import { useStoreActions, useStoreState } from "app/state/store/hooks";

interface Props {
  buttonLabel: string;
  helperText: string;
  icon: React.ReactNode;
  selectedItem: string;
  type: ChartProperty;
  componentType?: "chart" | "table" | "kpi_box";
  error?: string;
}
export function AssetSelect({
  buttonLabel,
  helperText,
  icon,
  type,
  selectedItem,
  componentType,
  error,
}: Readonly<Props>) {
  const setSelectedController = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.setItem,
  );
  const selectedController = useStoreState(
    (state) => state.RBReportItemsControllerState.item,
  );

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          maxHeight: "65px",
          minHeight: "40px",
          border: `0.5px solid ${error ? "#EA1541" : "#ADB5BD"}`,
          borderRadius: "4px",
          background: "#FFFFFF",
        }}
      >
        <Box
          sx={{
            background: "#F1F3F5",
            borderRight: "0.5px solid #ADB5BD",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "4px 8px",
            borderTopLeftRadius: "4px",
            borderBottomLeftRadius: "4px",
          }}
        >
          {icon}
        </Box>
        {selectedItem ? (
          <Button
            data-cy={`rb-select-${type}`}
            aria-label={`${type === "chartType" ? "Change chart type" : "Change dataset"}: ${selectedItem}`}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              padding: "0 8px",
              svg: {
                flexShrink: 0,
              },
              textTransform: "none",
              fontSize: "14px",
            }}
            onClick={() => {
              if (selectedController) {
                if (componentType === "table") {
                  setSelectedController({
                    ...selectedController,
                    extra: {
                      table: {
                        showDatasetModal: true,
                      },
                    },
                  });
                } else if (componentType === "kpi_box") {
                  setSelectedController({
                    ...selectedController,
                    extra: {
                      kpi_box: {
                        showDatasetModal: true,
                      },
                    },
                  });
                } else {
                  setSelectedController({
                    ...selectedController,
                    extra: {
                      chart: {
                        listToDisplay: type,
                      },
                    },
                  });
                }
              }
            }}
          >
            <Typography>{selectedItem}</Typography>
            <ArrowUpDown />
          </Button>
        ) : (
          <Box
            sx={{
              padding: "4px 8px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <Button
              data-cy={`rb-select-${type}`}
              onClick={() => {
                if (selectedController) {
                  if (componentType === "table") {
                    setSelectedController({
                      ...selectedController,
                      extra: {
                        table: {
                          showDatasetModal: true,
                        },
                      },
                    });
                  } else if (componentType === "kpi_box") {
                    setSelectedController({
                      ...selectedController,
                      extra: {
                        kpi_box: {
                          showDatasetModal: true,
                        },
                      },
                    });
                  } else {
                    setSelectedController({
                      ...selectedController,
                      extra: {
                        chart: {
                          listToDisplay: type,
                        },
                      },
                    });
                  }
                }
              }}
              startIcon={<AddIcon htmlColor="#000000" />}
              sx={{
                height: "35px",
                width: "100%",
                background: "#ffffff",
                color: "#000000",
                textTransform: "none",
                fontWeight: 400,
                fontSize: "14px",
                padding: "9px 12px",
                gap: "20px",
                justifyContent: "flex-start",
                border: "0.5px solid #98A1AA",
                "&:hover": {
                  borderColor: "#3154F4",
                  color: "#3154F4",
                  svg: { fill: "#3154F4" },
                },
              }}
            >
              {buttonLabel}
            </Button>
          </Box>
        )}
      </Box>
      {error || !selectedItem ? (
        <Typography color="#EA1541" fontSize={"14px"}>
          {error ?? helperText}
        </Typography>
      ) : null}
    </Box>
  );
}
