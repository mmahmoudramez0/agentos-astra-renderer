import React from "react";
import { Composition } from "remotion";
import { Video, VideoProps, totalFrames } from "./Video";

const placeholder: VideoProps = {
  beats: [],
  endCard: { durationInFrames: 96, line1: "", line2: "" },
  audio: "",
  aiLabel: "",
};

export const Root: React.FC = () => (
  <Composition
    id="Video"
    component={Video}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={96}
    defaultProps={placeholder}
    calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(props) })}
  />
);
