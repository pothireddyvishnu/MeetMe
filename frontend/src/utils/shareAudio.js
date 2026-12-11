export function createShareAudio(screenAudio) {
    const context = new AudioContext();
    const output = context.createMediaStreamDestination();
    const shared = context.createMediaStreamSource(new MediaStream([screenAudio]));
    shared.connect(output);
    let microphone;
    let source;
    return {
        get track() { return output.stream.getAudioTracks()[0]; },
        async start() { await context.resume(); },
        setMicrophone(track) {
            if (microphone === track) return;
            microphone = track;
            source?.disconnect();
            source = track ? context.createMediaStreamSource(new MediaStream([track])) : null;
            source?.connect(output);
        },
        stop() {
            this.track.stop();
            context.close().catch(() => {});
        },
    };
}
