import SceneKit
import SwiftUI

struct MovementSceneView: UIViewRepresentable {
    var scene: SCNScene
    var high: Double
    var turned: Double

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView()
        view.scene = scene
        view.backgroundColor = UIColor(red: 0.992, green: 0.988, blue: 0.976, alpha: 1)
        view.allowsCameraControl = true
        view.autoenablesDefaultLighting = true
        view.antialiasingMode = .multisampling4X

        let camera = SCNNode()
        camera.camera = SCNCamera()
        camera.camera?.fieldOfView = 28
        camera.position = SCNVector3(0, 0, 90 as Float)
        scene.rootNode.addChildNode(camera)
        view.pointOfView = camera

        if let root = scene.rootNode.childNodes.first {
            root.eulerAngles = SCNVector3(Float(high - .pi / 2), 0, Float(turned))
        }
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {
        view.scene = scene
    }
}
