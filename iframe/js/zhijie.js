// 支持SVG文件上传和缩放功能的元件排列功能
async function arrange_from_svg(beilv, reverse = false) {
	try {
		// 检查缩放参数
		if (beilv === 0 || beilv === null || beilv === undefined) {
			throw new Error('请提供缩放参数（数字）');
		}

		// 1. 获取选中的元件
		const validItems = await eda.pcb_SelectControl.getAllSelectedPrimitives();
		const count = validItems.length;
		console.log('选中的个数：', count);

		if (count < 1) {
			throw new Error(`没有选中的目标`);
		}

		// 2. 计算选中元件的中心点
		let sum_x = 0;
		let sum_y = 0;
		for (let i = 0; i < count; i++) {
			sum_x += validItems[i].getState_X();
			sum_y += validItems[i].getState_Y();
		}

		const centerX = sum_x / count;
		const centerY = sum_y / count;
		console.log('中心坐标：', centerX, centerY);

		// 3. 创建文件上传输入
		const fileInput = document.createElement('input');
		fileInput.type = 'file';
		fileInput.accept = '.svg,image/svg+xml';
		fileInput.style.display = 'none';

		// 4. 处理文件选择
		fileInput.onchange = async function (event) {
			const file = event.target.files[0];
			if (!file)
				return;

			try {
				// 读取SVG文件内容
				const svgContent = await readFileAsText(file);

				// 5. 创建临时SVG元素来解析路径
				const svgElement = createTempSVG(svgContent);
				const pathElement = extractPathFromSVG(svgElement);

				if (!pathElement) {
					throw new Error('SVG文件中没有找到有效的路径元素');
				}

				// 6. 从路径中提取点
				const pathPoints = extractPointsFromPath(pathElement, count);

				console.log('提取的原始点数量:', pathPoints.length);

				// 6.5. 只有手动指定reverse参数时才翻转
				// 注意：带有翻转矩阵的SVG（如 matrix(1 0 0 -1 ...)）不需要自动翻转
				// 因为路径数据在SVG坐标系中已经是正确的
				if (reverse) {
					console.log('应用手动指定的180度旋转');
					for (let i = 0; i < pathPoints.length; i++) {
						const oldX = pathPoints[i].x;
						const oldY = pathPoints[i].y;
						pathPoints[i].x = 2 * centerX - oldX;
						pathPoints[i].y = 2 * centerY - oldY;
						console.log(`点${i}: (${oldX.toFixed(2)}, ${oldY.toFixed(2)}) -> (${pathPoints[i].x.toFixed(2)}, ${pathPoints[i].y.toFixed(2)})`);
					}
				}

				// 7. 应用缩放变换
				const scaledPoints = applyScaleToPoints(pathPoints, beilv);

				// 8. 调整点坐标到中心位置
				const adjustedPoints = adjustPointsToCenter(scaledPoints, centerX, centerY);

				// 9. 排列元件
				arrangeItemsAtPoints(validItems, adjustedPoints);

				// 清理临时元素
				cleanupTempElements(svgElement);

				// eda.sys_ToastMessage.showMessage(`成功将 ${count} 个元件按照${scaleValue}倍缩放的SVG路径排列`, 0);
			}
			catch (error) {
				eda.sys_ToastMessage.showMessage(`处理SVG文件失败: ${error.message}`, 1);
				console.error('SVG处理错误:', error);
			}
		};

		// 触发文件选择
		document.body.appendChild(fileInput);
		fileInput.click();
		document.body.removeChild(fileInput);
	}
	catch (error) {
		eda.sys_ToastMessage.showMessage(error.message, 1);
	}
}

// 应用缩放变换到点集
function applyScaleToPoints(points, beilv) {
	if (points.length === 0)
		return points;

	// 计算路径的中心点
	let minX = Infinity; let minY = Infinity;
	let maxX = -Infinity; let maxY = -Infinity;

	points.forEach((point) => {
		minX = Math.min(minX, point.x);
		minY = Math.min(minY, point.y);
		maxX = Math.max(maxX, point.x);
		maxY = Math.max(maxY, point.y);
	});

	const pathCenterX = (minX + maxX) / 2;
	const pathCenterY = (minY + maxY) / 2;
	console.log(pathCenterX);
	console.log(pathCenterY);
	console.log(minX);
	console.log(minY);
	console.log(maxX);
	console.log(maxY);
	// 应用缩放变换
	// if (chang2!=0&&kuan1==0) {
	//     kuan1=chang2*(maxY-minY)/(maxX-minX);
	//     return points.map(point => ({
	//         x: pathCenterX + (point.x - pathCenterX) * chang2/(maxX-minX),
	//         y: pathCenterY + (point.y - pathCenterY) * chang2*(maxY-minY)/(maxX-minX)/(maxX-minX)
	//     }));

	// }
	// else if (chang2==0&&kuan1!=0) {
	//     chang2=kuan1*(maxX-minX)/(maxY-minY);
	//     return points.map(point => ({
	//         x: pathCenterX + (point.x - pathCenterX) * kuan1*(maxX-minX)/(maxY-minY)/(maxY-minY),
	//         y: pathCenterY + (point.y - pathCenterY) * kuan1/(maxY-minY)
	//     }));
	// }
	// else
	// {
	//     eda.sys_ToastMessage.showMessage(`请只输入长或宽 不要都输入`, 1);
	// }
	return points.map(point => ({
		x: pathCenterX + (point.x - pathCenterX) * beilv,
		y: pathCenterY + (point.y - pathCenterY) * beilv,
	}));
}

// 辅助函数：读取文件为文本
function readFileAsText(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = e => resolve(e.target.result);
		reader.onerror = e => reject(new Error('文件读取失败'));
		reader.readAsText(file);
	});
}

// 辅助函数：创建临时SVG元素
function createTempSVG(svgContent) {
	const parser = new DOMParser();
	const doc = parser.parseFromString(svgContent, 'image/svg+xml');
	const svgElement = doc.querySelector('svg');

	if (!svgElement) {
		throw new Error('无效的SVG文件格式');
	}

	return svgElement;
}

// 辅助函数：从SVG中提取路径元素
function extractPathFromSVG(svgElement) {
	// 首先查找所有path元素
	const allPaths = svgElement.querySelectorAll('path');

	console.log('找到的path数量:', allPaths.length);

	// 检测SVG是否有翻转（上下镜像）
	// 检查是否有 transform="matrix(... -1 ...)" 这样的翻转矩阵
	let needsFlipCorrection = false;
	let flipCenterY = 0;

	// 检查svg根元素的transform
	const svgTransform = svgElement.getAttribute('transform');
	console.log('SVG根元素transform:', svgTransform);
	if (svgTransform && svgTransform.includes('-1')) {
		console.log('检测到SVG根元素有翻转:', svgTransform);
		needsFlipCorrection = true;
	}

	// 检查所有g元素的transform
	const allGroups = svgElement.querySelectorAll('g');
	console.log('找到的g元素数量:', allGroups.length);
	allGroups.forEach((group, index) => {
		const groupTransform = group.getAttribute('transform');
		console.log(`g[${index}] transform:`, groupTransform);
		if (groupTransform && groupTransform.includes('-1')) {
			console.log(`检测到第${index}个g元素有翻转:`, groupTransform);
			needsFlipCorrection = true;

			// 尝试从matrix中提取偏移量
			// matrix(a b c d e f) -> matrix(scaleX, skewY, skewX, scaleY, translateX, translateY)
			// 对于 matrix(1 0 0 -1 0 1020)，translateY = 1020
			const matrixMatch = groupTransform.match(/matrix\(([^)]+)\)/);
			if (matrixMatch) {
				const values = matrixMatch[1].split(/[\s,]+/).map(Number.parseFloat);
				if (values.length >= 6) {
					flipCenterY = values[5] / 2;
					console.log('计算出的翻转中心Y坐标:', flipCenterY);
				}
			}
		}
	});

	console.log('翻转检测结果 needsFlipCorrection:', needsFlipCorrection);

	// 调试：打印所有path的d属性
	allPaths.forEach((path, index) => {
		const d = path.getAttribute('d');
		const stroke = path.getAttribute('stroke');
		const fill = path.getAttribute('fill');
		console.log(`Path ${index}: d="${d}", stroke="${stroke}", fill="${fill}"`);
	});

	// 查找circle元素
	const allCircles = svgElement.querySelectorAll('circle');
	console.log('找到的circle数量:', allCircles.length);

	// 如果有circle，转换为路径
	let circlePaths = [];
	allCircles.forEach((circle, index) => {
		const circlePathD = convertCircleToPath(circle);
		if (circlePathD) {
			circlePaths.push(circlePathD);
			console.log(`Circle ${index} 转换后的路径:`, circlePathD);
		}
	});

	// 合并所有路径数据
	let allPathData = [];

	// 首先添加有stroke的path的d属性（这些是实际绘制用的）
	allPaths.forEach((path) => {
		const d = path.getAttribute('d');
		const stroke = path.getAttribute('stroke');

		// 如果有stroke属性且d不为空，这就是有效路径
		if (stroke && d && d.trim() && d.trim().length > 0) {
			console.log('找到有效stroke路径:', d);
			allPathData.push(d);
		}
	});

	// 然后添加转换后的circle路径
	circlePaths.forEach((d) => {
		allPathData.push(d);
	});

	// 如果还是没有找到，尝试其他方式
	if (allPathData.length === 0) {
		console.warn('没有找到stroke路径，尝试使用所有非空的d');
		allPaths.forEach((path) => {
			const d = path.getAttribute('d');
			if (d && d.trim() && d.trim().length > 0) {
				console.log('备用路径:', d);
				allPathData.push(d);
			}
		});
	}

	// 如果还是没有，抛出错误
	if (allPathData.length === 0) {
		throw new Error('SVG文件中没有找到有效的路径元素');
	}

	console.log('总共找到的路径数据:', allPathData.length);

	// 合并所有路径
	let combinedD = '';
	allPathData.forEach((d, index) => {
		let pathD = d.trim();
		// 如果不是第一个路径，确保从新位置开始（添加 M 命令）
		if (index > 0 && !pathD.startsWith('M')) {
			// 找到第一个命令字母
			const match = pathD.match(/^[MLQCZA]/i);
			if (match) {
				const cmd = match[0];
				const coords = pathD.substring(cmd.length).trim();
				pathD = `M ${coords}`;
			}
		}
		combinedD += (combinedD ? ' ' : '') + pathD;
	});

	console.log('合并后的完整路径:', combinedD);

	// 创建路径元素
	const newPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	newPath.setAttribute('d', combinedD.trim());

	// 如果需要翻转修正，存储到路径元素的自定义属性中
	if (needsFlipCorrection) {
		newPath.setAttribute('data-needs-flip-correction', 'true');
		newPath.setAttribute('data-flip-center-y', flipCenterY.toString());
		console.log('标记路径需要翻转修正，中心Y:', flipCenterY);
	}

	return newPath;
}

// 辅助函数：将circle元素转换为path的d属性
function convertCircleToPath(circleElement) {
	const cx = Number.parseFloat(circleElement.getAttribute('cx')) || 0;
	const cy = Number.parseFloat(circleElement.getAttribute('cy')) || 0;
	const r = Number.parseFloat(circleElement.getAttribute('r'));

	if (isNaN(r) || r <= 0) {
		console.warn('无效的circle半径');
		return null;
	}

	// 使用贝塞尔曲线近似圆形的控制点距离
	// κ (kappa) = 0.5522847498 是用于圆形近似的标准值
	const k = r * 0.5522847498;

	// 构建圆形路径：使用4个三次贝塞尔曲线
	// 从顶部开始(12点钟方向)，顺时针方向
	// 使用绝对坐标确保正确性
	const d = `M ${cx.toFixed(6)} ${(cy - r).toFixed(6)} `
		+ `C ${(cx + k).toFixed(6)} ${(cy - r).toFixed(6)} ${(cx + r).toFixed(6)} ${(cy - k).toFixed(6)} ${(cx + r).toFixed(6)} ${cy.toFixed(6)} `
		+ `C ${(cx + r).toFixed(6)} ${(cy + k).toFixed(6)} ${(cx + k).toFixed(6)} ${(cy + r).toFixed(6)} ${cx.toFixed(6)} ${(cy + r).toFixed(6)} `
		+ `C ${(cx - k).toFixed(6)} ${(cy + r).toFixed(6)} ${(cx - r).toFixed(6)} ${(cy + k).toFixed(6)} ${(cx - r).toFixed(6)} ${cy.toFixed(6)} `
		+ `C ${(cx - r).toFixed(6)} ${(cy - k).toFixed(6)} ${(cx - k).toFixed(6)} ${(cy - r).toFixed(6)} ${cx.toFixed(6)} ${(cy - r).toFixed(6)} `
		+ 'Z';

	console.log(`圆形路径: 中心(${cx}, ${cy}), 半径 ${r}, 控制点距离 ${k.toFixed(4)}`);

	return d;
}

// 辅助函数：从路径中提取等距点
function extractPointsFromPath(pathElement, pointCount) {
	const totalLength = pathElement.getTotalLength();
	const points = [];

	// 计算每个点的间距
	const stepDistance = totalLength / (pointCount - 1);

	// 提取点
	for (let i = 0; i < pointCount; i++) {
		const distance = i * stepDistance;
		const point = pathElement.getPointAtLength(distance);
		points.push({ x: point.x, y: point.y });
	}

	return points;
}

// 辅助函数：调整点坐标到中心位置
function adjustPointsToCenter(points, centerX, centerY) {
	if (points.length === 0)
		return points;

	// 计算路径的边界框
	let minX = Infinity; let minY = Infinity;
	let maxX = -Infinity; let maxY = -Infinity;

	points.forEach((point) => {
		minX = Math.min(minX, point.x);
		minY = Math.min(minY, point.y);
		maxX = Math.max(maxX, point.x);
		maxY = Math.max(maxY, point.y);
	});

	// 计算路径的中心
	const pathCenterX = (minX + maxX) / 2;
	const pathCenterY = (minY + maxY) / 2;

	// 计算偏移量
	const offsetX = centerX - pathCenterX;
	const offsetY = centerY - pathCenterY;

	// 调整所有点的坐标
	return points.map(point => ({
		x: point.x + offsetX,
		y: point.y + offsetY,
	}));
}

// 辅助函数：在指定点排列元件
function arrangeItemsAtPoints(items, points) {
	for (let i = 0; i < items.length && i < points.length; i++) {
		items[i].setState_X(points[i].x);
		items[i].setState_Y(points[i].y);
		items[i].done();
	}
}

// 辅助函数：清理临时元素
function cleanupTempElements(svgElement) {
	// 移除临时创建的SVG元素
	if (svgElement && svgElement.parentNode) {
		svgElement.parentNode.removeChild(svgElement);
	}
}
