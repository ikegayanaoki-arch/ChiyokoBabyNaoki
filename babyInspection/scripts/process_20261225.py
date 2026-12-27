"""Track the blue monitor screen and rectify it; requires OpenCV and NumPy."""
from pathlib import Path
import cv2
import numpy as np
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]

def corners(frame):
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, (65, 45, 20), (145, 255, 255))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in sorted(contours, key=cv2.contourArea, reverse=True):
        if cv2.contourArea(c) < frame.shape[0]*frame.shape[1]*.07:
            continue
        hull = cv2.convexHull(c)
        quad = cv2.approxPolyDP(hull, .025*cv2.arcLength(hull, True), True)
        if len(quad) != 4:
            continue
        p = quad[:, 0].astype(np.float32)
        # Screen is on the left; exclude the lower console.
        if p[:, 0].mean() > frame.shape[1]*.65:
            continue
        sums = p.sum(axis=1)
        diffs = p[:, 0]-p[:, 1]
        return p[[np.argmin(sums), np.argmax(diffs), np.argmax(sums), np.argmin(diffs)]]
    return None

if __name__ == '__main__':
    cap = cv2.VideoCapture(str(ROOT/'videos/20261225/original.mp4'))
    fps = cap.get(cv2.CAP_PROP_FPS)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    points = []
    for i in range(n):
        ok, frame = cap.read()
        if not ok: break
        p = corners(frame)
        points.append(p.tolist() if p is not None else None)
    cap.release()
    valid = np.array([i for i,p in enumerate(points) if p is not None])
    if len(valid) < len(points)*.95:
        raise RuntimeError(f'Too few detections: {len(valid)}/{len(points)}')
    tracked = np.array([points[i] for i in valid])
    # Fill rare missed detections, then smooth a short centered window.
    coords = np.stack([np.interp(np.arange(len(points)), valid, tracked[:,j,k]) for j in range(4) for k in range(2)],axis=1).reshape(-1,4,2)
    coords = np.stack([np.convolve(np.pad(coords[:,j,k], (2,2), mode='edge'), np.ones(5)/5, mode='valid') for j in range(4) for k in range(2)],axis=1).reshape(-1,4,2)
    (ROOT/'videos/20261225/tracking.json').write_text(json.dumps({'fps':fps,'frames':len(points),'detected':len(valid),'corners':coords.round(2).tolist()}))
    cap = cv2.VideoCapture(str(ROOT/'videos/20261225/original.mp4'))
    proc = subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','960x720','-r',str(fps),'-i','pipe:0','-i',str(ROOT/'videos/20261225/original.mp4'),'-map','0:v','-map','1:a:0','-c:v','libx264','-preset','fast','-crf','24','-pix_fmt','yuv420p','-c:a','copy','-map_metadata','-1','-movflags','+faststart',str(ROOT/'videos/20261225/monitor_front.mp4')],stdin=subprocess.PIPE)
    dest = np.float32([[0,0],[959,0],[959,719],[0,719]])
    last_corrected = None
    for i,p in enumerate(coords):
        ok, frame = cap.read()
        if not ok: raise RuntimeError('Unexpected decode end')
        # Slight inward inset removes screen bezel and boundary pixels.
        p = p.astype(np.float32)
        p = p.mean(axis=0)+(p-p.mean(axis=0))*.992
        corrected = cv2.warpPerspective(frame, cv2.getPerspectiveTransform(p,dest),(960,720))
        if i > valid[-1] and last_corrected is not None:
            corrected = last_corrected
        else:
            last_corrected = corrected
        proc.stdin.write(corrected.tobytes())
        if i%900==0: print(f'{i}/{len(coords)}',flush=True)
    proc.stdin.close()
    if proc.wait(): raise RuntimeError('Encoder failed')
    print(f'Finished; detected {len(valid)}/{len(points)} frames')
