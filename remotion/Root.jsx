import React from 'react';
import { Composition } from 'remotion';
import { Short } from './Short.jsx';

// The website sends the same scenes it puts in the HyperFrames page (props.json): brand, music, scenes [{title, text, photo, sec}].
const sample = {
  brand: '818digitalagency.com', music: null, fps: 30, width: 1080, height: 1920,
  scenes: [
    { title: 'Just registered your business in NB?', text: 'Here are 3 things to do in your first 30 days.', photo: null, sec: 4 },
    { title: 'Free business audit', text: '818digitalagency.com', photo: null, sec: 3 },
  ],
};

export const Root = () => (
  <Composition
    id="Short"
    component={Short}
    defaultProps={sample}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={210}
    calculateMetadata={({ props }) => {
      const fps = props.fps || 30;
      const seconds = (props.scenes || []).reduce((a, s) => a + Number(s.sec || 4), 0) || 7;
      return { fps, width: props.width || 1080, height: props.height || 1920, durationInFrames: Math.round(seconds * fps) };
    }}
  />
);
